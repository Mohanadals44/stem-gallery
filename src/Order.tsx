import React, { useEffect, useState } from "react";
import { Flower2, ArrowRight } from "lucide-react";
import { useShop, Link, api } from "./ui";
import { brandName, price, title, today, money } from "./catalog.mjs";

function Track({ id }: { id: string }) {
  const { setBag } = useShop(),
    [order, set] = useState<any>(null),
    [error, fail] = useState("");
  useEffect(() => {
    if (!id) return;
    let timer: number,
      canceled = false;
    const check = () =>
      api("order/" + encodeURIComponent(id))
        .then((o) => {
          if (canceled) return;
          set(o);
          if (o.status === "Awaiting payment")
            timer = window.setTimeout(check, 5000);
          else if (
            o.status !== "Expired" &&
            sessionStorage.getItem("purchase") === o.id
          ) {
            sessionStorage.removeItem("purchase");
            setBag([]);
          }
        })
        .catch((err) => fail(err.message));
    check();
    return () => {
      canceled = true;
      clearTimeout(timer);
    };
  }, [id]);
  return (
    <section className="section track stack">
      {order ? (
        <>
          <Flower2 className="bloom" size={56} />
          <small>
            {order.demo ? "Demo order · No payment taken" : brandName}
          </small>
          <h1>
            {order.status === "Confirmed" ? "Order confirmed" : order.status}
          </h1>
          <p>
            {order.method} · {order.date} · {money(order.total)}
          </p>
          <p>
            Keep this private link to track your flowers and see the florist’s
            photo when it’s ready.
          </p>
          <code>{order.id}</code>
          {order.finished && (
            <img src={order.finished} alt="Your finished arrangement" />
          )}
          <button className="under" onClick={() => window.print()}>
            Print confirmation
          </button>
          <Link to="home">Continue shopping</Link>
        </>
      ) : id && !error ? (
        <p>Checking order…</p>
      ) : (
        <>
          <h1>Track an order</h1>
          {error && <p>{error}</p>}
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              location.hash =
                "order/" +
                String(new FormData(e.currentTarget).get("id")).trim();
            }}
          >
            <label>
              Private tracking code
              <input
                name="id"
                defaultValue={localStorage.getItem("last-order") || ""}
                required
              />
            </label>
            <button className="button">Check status</button>
          </form>
        </>
      )}
    </section>
  );
}
export default function Order({ page, id }: { page: string; id: string }) {
  const { bag, user, c, demo, open } = useShop();
  const [delivery, choose] = useState(false),
    [busy, wait] = useState(false),
    [error, fail] = useState(""),
    [discount, apply] = useState(0),
    [code, edit] = useState("");
  const subtotal =
      bag.reduce((n, l) => n + Math.round(price(c, l) * 100) * l.qty, 0) / 100,
    fee = delivery ? c.delivery : 0,
    total = Math.round((subtotal + fee - discount) * 100) / 100;
  if (page !== "checkout") return <Track id={id} />;
  if (!bag.length)
    return (
      <section className="section stack">
        <h2>Your bag is empty</h2>
        <Link to="shop">Shop Flowers</Link>
      </section>
    );
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const details = {
      ...Object.fromEntries(new FormData(e.currentTarget)),
      method: delivery ? "Delivery" : "Pickup",
    };
    fail("");
    wait(true);
    try {
      const data = { details, bag, promo: code.trim() };
      const result = await api("quote", data);
      if (result.total !== total || result.discount !== discount) {
        apply(result.discount);
        fail("Your total has changed. Please review it and confirm.");
        return;
      }
      const order = await api("order", { ...data, total });
      sessionStorage.setItem("purchase", order.id);
      localStorage.setItem("last-order", order.id);
      if (order.url) location.assign(order.url);
      else location.hash = "order/" + order.id;
    } catch (err: any) {
      fail(err.message);
    } finally {
      wait(false);
    }
  }
  return (
    <form className="section detail checkout" onSubmit={submit}>
      <div className="stack">
        <h1>Checkout</h1>
        {demo && (
          <p className="demoNote">
            Demo checkout. Use sample details. No payment or delivery will be
            made.
          </p>
        )}
        {!user && (
          <p>
            Continue as a guest or{" "}
            <button
              type="button"
              className="under"
              onClick={() => open("account")}
            >
              sign in
            </button>
            .
          </p>
        )}
        <label>
          Full name
          <input name="name" autoComplete="name" required />
        </label>
        <label>
          Email
          <input
            type="email"
            autoComplete="email"
            name="email"
            required
            defaultValue={user}
            key={user}
          />
        </label>
        <label>
          Phone
          <input type="tel" autoComplete="tel" name="phone" required />
        </label>
        <div className="chips">
          {["Store pickup", "Local delivery"].map((s, i) => (
            <button
              key={i}
              type="button"
              aria-pressed={delivery === !!i}
              onClick={() => choose(!!i)}
            >
              {s}
            </button>
          ))}
        </div>
        {delivery ? (
          <>
            {c.zone && <p>Delivery postal codes · {c.zone}</p>}
            <label>
              Recipient
              <input name="recipient" required />
            </label>
            <label>
              Street address, unit and city
              <input name="address" required />
            </label>
            <label>
              Postal code
              <input autoComplete="postal-code" name="zip" required />
            </label>
          </>
        ) : (
          <p>
            {c.address} {c.hours}
          </p>
        )}
        <label>
          {delivery ? "Delivery" : "Pickup"} date
          <input name="date" type="date" min={today()} required />
        </label>
        {c.closed && <p>Unavailable dates · {c.closed}</p>}
        <label>
          Instructions or service time
          <textarea maxLength={500} name="instructions" />
        </label>
        <label>
          Gift message
          <textarea name="gift" maxLength={350} />
        </label>
      </div>
      <div className="stack">
        <h2>Your order</h2>
        {bag.map((l, i) => (
          <div className="line" key={i}>
            <img src={l.images?.[0] || c.products[l.id]?.image} alt="" />
            {l.qty} × {title(c, l)}
            <span>{money(price(c, l) * l.qty)}</span>
          </div>
        ))}
        <button className="under" type="button" onClick={() => open("bag")}>
          Edit bag
        </button>
        <div className="inline">
          <input
            aria-label="Discount code"
            placeholder="Discount code"
            value={code}
            onChange={(e) => {
              edit(e.target.value);
              apply(0);
            }}
          />
          <button
            type="button"
            onClick={async () => {
              try {
                const r = await api("discount", { code, bag });
                apply(r.discount);
                fail("");
              } catch (e: any) {
                fail(e.message);
              }
            }}
          >
            Apply
          </button>
        </div>
        <div className="row">
          Subtotal<span>{money(subtotal)}</span>
        </div>
        {!!discount && (
          <div className="row">
            Discount<span>−{money(discount)}</span>
          </div>
        )}
        <div className="row">
          {delivery ? "Delivery" : "Pickup"}
          <span>{money(fee)}</span>
        </div>
        <h3 className="row">
          Total <span>{money(total)}</span>
        </h3>
        {error && <strong role="alert">{error}</strong>}
        <button className="button full" disabled={busy}>
          {busy
            ? "Checking availability…"
            : demo
              ? "Place demo order"
              : "Continue to Stripe"}
          <ArrowRight size={17} />
        </button>
      </div>
    </form>
  );
}
