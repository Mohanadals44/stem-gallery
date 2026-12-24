import express from "express";
import Stripe from "stripe";
import { DatabaseSync } from "node:sqlite";
import { randomUUID, randomBytes, timingSafeEqual, scrypt } from "node:crypto";
import { promisify } from "node:util";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { brandName, initial, price } from "./src/catalog.mjs";
import {
  valid,
  validateConfig,
  quote,
  reserve,
  emailOk,
  photo,
} from "./business.mjs";
const {
  ADMIN_KEY,
  STRIPE_SECRET_KEY,
  STRIPE_WEBHOOK_SECRET,
  SITE_URL,
  DB_PATH = ".data/shop.sqlite",
  PORT = 5173,
  HOST = "127.0.0.1",
} = process.env;
const prod = process.argv.includes("--production");
const stripe = STRIPE_SECRET_KEY ? new Stripe(STRIPE_SECRET_KEY) : null;
if (stripe && (!STRIPE_WEBHOOK_SECRET || !SITE_URL || !ADMIN_KEY))
  throw Error("Configure the webhook, store URL and admin access first.");
const app = express();
app.disable("x-powered-by");
mkdirSync(dirname(DB_PATH), { recursive: true });
const db = new DatabaseSync(DB_PATH);
db.exec(`PRAGMA journal_mode=WAL;
 CREATE TABLE IF NOT EXISTS store(id INTEGER PRIMARY KEY,data TEXT,version INTEGER);
 CREATE TABLE IF NOT EXISTS accounts(email TEXT PRIMARY KEY,salt TEXT,hash BLOB);
 CREATE TABLE IF NOT EXISTS sessions(id TEXT PRIMARY KEY,email TEXT,expires INTEGER);
 CREATE TABLE IF NOT EXISTS orders(id TEXT PRIMARY KEY,owner TEXT,data TEXT);
 CREATE TABLE IF NOT EXISTS inquiries(id TEXT PRIMARY KEY,data TEXT);`);
const sql = (s) => db.prepare(s);
sql("INSERT OR IGNORE INTO store VALUES(1,?,0)").run(JSON.stringify(initial));
const config = () => JSON.parse(sql("SELECT data FROM store").get().data);
const revision = () => sql("SELECT version FROM store").get().version;
const save = (c) =>
  sql("UPDATE store SET data=?,version=version+1").run(JSON.stringify(c));
const getOrder = (id) =>
  JSON.parse(sql("SELECT data FROM orders WHERE id=?").get(id)?.data || "null");
const update = (o) =>
  sql("UPDATE orders SET data=? WHERE id=?").run(JSON.stringify(o), o.id);
const decode = (rows) => rows.map((r) => JSON.parse(r.data));
function transaction(fn) {
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = fn();
    db.exec("COMMIT");
    return result;
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
}
// Append varieties without changing previous ids or overwriting the shop's pricing.
// Live stores must confirm stock before selling the new variety.
transaction(() => {
  const c = config();
  if (c.flowers.length >= 6 && c.flowers.length < initial.flowers.length) {
    for (const addition of initial.flowers.slice(c.flowers.length))
      c.flowers.push({ ...addition, stock: stripe ? 0 : addition.stock });
    save(c);
  }
});
function settle(id, session) {
  transaction(() => {
    const o = getOrder(id);
    if (!o || o.status !== "Awaiting payment" || o.demo) return;
    if (session && o.session && session.id !== o.session) return;
    if (!session || session.status === "expired") {
      const c = config();
      reserve(c, o.stock, 1);
      save(c);
      o.status = "Expired";
    } else if (
      session.payment_status === "paid" &&
      session.currency === "usd" &&
      session.amount_total === Math.round(o.total * 100)
    ) {
      o.status = "Confirmed";
    }
    update(o);
  });
}
app.post(
  "/api/webhook",
  express.raw({ type: "application/json" }),
  (req, res) => {
    let event;
    try {
      event = stripe.webhooks.constructEvent(
        req.body,
        req.headers["stripe-signature"],
        STRIPE_WEBHOOK_SECRET,
      );
    } catch {
      return res.sendStatus(400);
    }
    if (
      [
        "checkout.session.completed",
        "checkout.session.expired",
        "checkout.session.async_payment_succeeded",
      ].includes(event.type)
    ) {
      const session = event.data.object;
      if (session.metadata?.floralOrder)
        settle(session.metadata.floralOrder, session);
    }
    res.sendStatus(200);
  },
);
const limit = new Map();
setInterval(() => {
  limit.clear();
  sql("DELETE FROM sessions WHERE expires<?").run(Date.now());
}, 60000).unref();
app.use(
  "/api",
  (req, res, next) => {
    res.set("Cache-Control", "no-store");
    if (req.method === "POST") {
      if (!req.is("application/json")) return res.sendStatus(415);
      let key = req.ip + req.path,
        n = (limit.get(key) || 0) + 1;
      limit.set(key, n);
      if (n > 30)
        return res
          .status(429)
          .json({ error: "Please wait a minute and retry." });
    }
    req.sid = req.headers.cookie?.match(/(?:^|; )fsid=([a-f0-9]+)/)?.[1] || "";
    req.user =
      sql("SELECT email FROM sessions WHERE id=? AND expires>?").get(
        req.sid,
        Date.now(),
      )?.email || "";
    next();
  },
  express.json({ limit: "10mb" }),
);
app.get("/api/store", (req, res) =>
  res.json({ c: { ...config(), promo: "" }, user: req.user, demo: !stripe }),
);
app.post(["/api/login", "/api/register"], async (req, res) => {
  const email = String(req.body.email).trim().toLowerCase(),
    pass = req.body.password;
  valid(
    emailOk(email) &&
      typeof pass === "string" &&
      pass.length >= 10 &&
      pass.length <= 256,
    "Enter an email and a password of 10 to 256 characters.",
  );
  const account = sql("SELECT * FROM accounts WHERE email=?").get(email);
  const salt = account?.salt || randomBytes(16).toString("hex"),
    hash = await promisify(scrypt)(pass, salt, 64);
  if (req.path.endsWith("register"))
    valid(
      sql("INSERT OR IGNORE INTO accounts VALUES(?,?,?)").run(email, salt, hash)
        .changes,
      "That email is already registered.",
    );
  else
    valid(
      account && timingSafeEqual(account.hash, hash),
      "Incorrect email or password.",
    );
  const id = randomBytes(32).toString("hex"),
    ttl = 604800000;
  sql("INSERT INTO sessions VALUES(?,?,?)").run(id, email, Date.now() + ttl);
  res
    .cookie("fsid", id, {
      httpOnly: true,
      sameSite: "lax",
      secure: SITE_URL?.startsWith("https:"),
      maxAge: ttl,
    })
    .json({ ok: true });
});
app.post("/api/logout", (req, res) => {
  sql("DELETE FROM sessions WHERE id=?").run(req.sid);
  res.clearCookie("fsid").json({ ok: true });
});
app.get("/api/history", (req, res) => {
  valid(req.user);
  res.json(
    decode(
      sql("SELECT data FROM orders WHERE owner=? ORDER BY rowid DESC").all(
        req.user,
      ),
    ).map(({ id, total, date, status }) => ({ id, total, date, status })),
  );
});
app.post("/api/inquiry", (req, res) => {
  const d = req.body;
  valid(
    emailOk(d.email) &&
      d.name &&
      (!d.photo || photo(d.photo)) &&
      Object.values(d).every((v) => ["string", "number"].includes(typeof v)),
    "Check your name, email and photo.",
  );
  sql("INSERT INTO inquiries VALUES(?,?)").run(
    randomUUID(),
    JSON.stringify({ ...d, created: new Date().toISOString() }),
  );
  res.json({ ok: true });
});
app.post("/api/discount", (req, res) => {
  const { code, bag } = req.body,
    c = config();
  valid(
    c.promo && code.trim().toUpperCase() === c.promo.trim().toUpperCase(),
    "Discount code not recognized.",
  );
  const total = bag.reduce(
    (sum, l) => sum + Math.round(price(c, l) * 100) * l.qty,
    0,
  );
  res.json({ discount: Math.round((total * c.percent) / 100) / 100 });
});
app.post("/api/quote", (req, res) => {
  const { total, discount } = quote(config(), req.body);
  res.json({ total, discount });
});
app.post("/api/order", async (req, res) => {
  const o = transaction(() => {
    const c = config(),
      result = quote(c, req.body);
    valid(
      req.body.total === result.total,
      "Prices have changed. Please refresh and check the total.",
    );
    const order = {
      ...result,
      id: randomUUID(),
      demo: !stripe,
      status: stripe ? "Awaiting payment" : "Confirmed",
      created: new Date().toISOString(),
    };
    reserve(c, order.stock);
    save(c);
    sql("INSERT INTO orders VALUES(?,?,?)").run(
      order.id,
      req.user,
      JSON.stringify(order),
    );
    return order;
  });
  if (!stripe) return res.json({ id: o.id });
  let session;
  try {
    session = await stripe.checkout.sessions.create(
      {
        mode: "payment",
        payment_method_types: ["card"],
        customer_email: o.details.email,
        expires_at: Math.floor(Date.now() / 1000) + 2100,
        line_items: [
          {
            price_data: {
              currency: "usd",
              unit_amount: Math.round(o.total * 100),
              product_data: {
                name: `${brandName} · ${o.details.method} · ${o.date}`,
              },
            },
            quantity: 1,
          },
        ],
        success_url: SITE_URL + "/#order/" + o.id,
        cancel_url: SITE_URL + "/#checkout",
        metadata: { floralOrder: o.id },
      },
      { idempotencyKey: o.id },
    );
  } catch (e) {
    settle(o.id, null);
    throw e;
  }
  update({ ...getOrder(o.id), session: session.id });
  res.json({ url: session.url, id: o.id });
});
app.get("/api/order/:id", async (req, res) => {
  let o = getOrder(req.params.id);
  valid(o, "Order not found. Check your tracking code.");
  if (stripe && o.status === "Awaiting payment" && o.session) {
    settle(o.id, await stripe.checkout.sessions.retrieve(o.session));
    o = getOrder(o.id);
  }
  const { id, status, date, demo, total, details, finished } = o;
  res.json({ id, status, date, demo, total, method: details.method, finished });
});
app.use("/api/admin", (req, res, next) => {
  if (!ADMIN_KEY || req.headers.authorization !== "Bearer " + ADMIN_KEY)
    return res.status(403).json({
      error: ADMIN_KEY
        ? "Invalid staff key."
        : "Configure ADMIN_KEY on the server to enable staff access.",
    });
  next();
});
app.get("/api/admin", (req, res) =>
  res.json({
    config: config(),
    version: revision(),
    orders: decode(sql("SELECT data FROM orders ORDER BY rowid DESC").all()),
    inquiries: sql("SELECT * FROM inquiries ORDER BY rowid DESC")
      .all()
      .map((r) => ({ ...JSON.parse(r.data), id: r.id })),
  }),
);
app.post("/api/admin/config", (req, res) => {
  transaction(() => {
    valid(
      req.body.version === revision(),
      "Stock changed. Reload the dashboard before editing.",
    );
    validateConfig(req.body.config, config());
    save(req.body.config);
  });
  res.json({ ok: true });
});
app.post("/api/admin/status", (req, res) => {
  const { id, status, finished } = req.body,
    o = getOrder(id);
  valid(
    o &&
      !["Awaiting payment", "Expired"].includes(o.status) &&
      [
        "Confirmed",
        "Arranging",
        "Ready for pickup",
        "Out for delivery",
        "Completed",
      ].includes(status),
  );
  if (finished) {
    valid(photo(finished));
    o.finished = finished;
  }
  o.status = status;
  update(o);
  res.json({ ok: true });
});
app.post("/api/admin/inquiry", (req, res) => {
  const r = sql("SELECT * FROM inquiries WHERE id=?").get(req.body.id);
  valid(r);
  const data = JSON.parse(r.data);
  data.handled = !data.handled;
  sql("UPDATE inquiries SET data=? WHERE id=?").run(JSON.stringify(data), r.id);
  res.json({ ok: true });
});
app.use("/api", (err, req, res, next) => {
  if (!err.public) console.error(err.message);
  res.status(400).json({
    error: err.public
      ? err.message
      : "Unable to process your request. Please check your details and try again.",
  });
});
if (prod) app.use(express.static("dist"));
else {
  const vite = await (
    await import("vite")
  ).createServer({
    server: {
      middlewareMode: true,
      fs: {
        deny: [
          ".env",
          ".env.*",
          "**/.git/**",
          "**/.data/**",
          "**/*.sqlite*",
          "**/*.{key,pem}",
        ],
      },
    },
  });
  app.use(vite.middlewares);
}
app.listen(Number(PORT), HOST, () =>
  console.log(`${brandName} running at http://${HOST}:${PORT}`),
);
