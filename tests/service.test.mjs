import { test } from "node:test";
import { once } from "node:events";
import { spawn } from "node:child_process";
import assert from "node:assert/strict";
import { today } from "../src/catalog.mjs";
test("Account, discount, concurrent sales, inquiry and publication of finished photo", async (t) => {
  const port = 5286;
  const server = spawn(process.execPath, ["server.mjs", "--production"], {
    env: {
      ...process.env,
      PORT: String(port),
      DB_PATH: ":memory:",
      ADMIN_KEY: "demo-key",
      STRIPE_SECRET_KEY: "",
    },
  });
  t.after(() => server.kill());
  server.stderr.pipe(process.stderr);
  await once(server.stdout, "data");
  const base = "http://127.0.0.1:" + port + "/api/";
  let cookie = "";
  async function call(path, data, expected = 200, staff = false) {
    const res = await fetch(base + path, {
      method: data ? "POST" : "GET",
      headers: {
        "content-type": "application/json",
        cookie,
        authorization: staff ? "Bearer demo-key" : "",
      },
      body: JSON.stringify(data),
    });
    if (res.headers.get("set-cookie"))
      cookie = res.headers.get("set-cookie").split(";")[0];
    const result = await res.json();
    assert.equal(
      res.status,
      expected,
      path + " " + (result.error || "unexpected success"),
    );
    return result;
  }
  await call("admin", undefined, 403);
  const account = {
    email: "customer@example.test",
    password: "local sample password",
  };
  await call("register", account);
  assert.equal((await call("store")).user, account.email);
  const shop = await call("admin", undefined, 200, true);
  const { config, version } = shop;
  Object.assign(config, { promo: "BLOOM", percent: 20 });
  config.flowers[0].stock = 12;
  await call("admin/config", { config, version }, 200, true);
  assert.equal((await call("store")).c.promo, "");
  const details = {
    name: "Test",
    email: account.email,
    method: "Pickup",
    date: today(),
    phone: "000000000",
  };
  const bag = [{ id: 1, size: 0, extras: [], qty: 1 }];
  const order = { details, bag, promo: "Bloom", total: 52 };
  assert.equal((await call("discount", { bag, code: "Bloom" })).discount, 13);
  await call("order", { ...order, total: 1 }, 400);
  const results = await Promise.all(
    [0, 1].map(() =>
      fetch(base + "order", {
        method: "POST",
        headers: { cookie, "content-type": "application/json" },
        body: JSON.stringify(order),
      }),
    ),
  );
  assert.deepEqual(results.map((r) => r.status).sort(), [200, 400]);
  const { id } = await results.find((r) => r.ok).json();
  assert.equal((await call("store")).c.flowers[0].stock, 0);
  await call("admin/config", { config, version }, 400, true);
  assert.equal((await call("history"))[0].id, id);
  await call("logout", {});
  await call("history", undefined, 400);
  await call("login", account);
  assert.equal((await call("history")).length, 1);
  const finished = "data:image/jpeg;base64,/9j/";
  await call(
    "admin/status",
    { id, status: "Ready for pickup", finished },
    200,
    true,
  );
  const result = await call("order/" + id);
  assert.equal(result.finished, finished);
  assert.equal(result.details, undefined);
  await call("inquiry", {
    mode: "weddings",
    email: account.email,
    name: "Sample",
    photo: finished,
  });
  const inquiry = (await call("admin", undefined, 200, true)).inquiries[0];
  await call("admin/inquiry", { id: inquiry.id }, 200, true);
  assert.equal(
    (await call("admin", undefined, 200, true)).inquiries[0].handled,
    true,
  );
});
