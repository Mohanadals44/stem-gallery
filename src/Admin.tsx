import React, { useState } from "react";
import { api, compress, useShop, type Config } from "./ui";
import { palette, money } from "./catalog.mjs";
export default function Admin() {
  const [key, setKey] = useState(""),
    [data, load] = useState<any>(),
    [tab, setTab] = useState(0),
    [err, error] = useState(""),
    [query, search] = useState("");
  const { refresh, notify } = useShop();
  async function run(path = "", body?: any) {
    try {
      error("");
      if (path) await api("admin/" + path, body, key);
      load(await api("admin", undefined, key));
      refresh();
      if (path) notify("Changes saved");
    } catch (e: any) {
      error(e.message);
    }
  }
  if (!data)
    return (
      <form
        className="section track stack"
        onSubmit={(e) => {
          e.preventDefault();
          run();
        }}
      >
        <h1>Florist access</h1>
        <label>
          Staff key
          <input
            type="password"
            required
            value={key}
            onChange={(e) => setKey(e.target.value)}
          />
        </label>
        <button className="button">Open dashboard</button>
        {err}
      </form>
    );
  const c: Config = data.config,
    orders = data.orders,
    redraw = () => load({ ...data });
  function field(obj: any, k: string | number, label = String(k)) {
    const numeric = typeof obj[k] === "number";
    return (
      <label key={label}>
        {label}
        <input
          type={numeric ? "number" : "text"}
          step="any"
          min="0"
          value={obj[k]}
          onChange={(e) => {
            obj[k] = numeric ? +e.target.value : e.target.value;
            redraw();
          }}
        />
      </label>
    );
  }
  const confirmed = orders.filter(
    (o: any) => !["Expired", "Awaiting payment"].includes(o.status),
  );
  async function upload(
    e: React.ChangeEvent<HTMLInputElement>,
    fn: (img: string) => void,
  ) {
    const file = e.target.files?.[0];
    if (file)
      try {
        fn(await compress(file));
      } catch {
        error("Use a JPG or PNG image.");
      }
  }
  return (
    <section className="section admin">
      <div className="row">
        <h2>Florist dashboard</h2>
        <button
          onClick={() => {
            setKey("");
            load(null);
          }}
        >
          Lock
        </button>
      </div>
      <p>
        {confirmed.length} confirmed orders ·{" "}
        {money(
          confirmed
            .filter((o: any) => !o.demo)
            .reduce((s: number, o: any) => s + o.total, 0),
        )}{" "}
        sales excluding demos ·{" "}
        {data.inquiries.filter((i: any) => !i.handled).length} open inquiries
      </p>
      <div className="chips">
        {[
          "Orders",
          "Inquiries",
          "Stems",
          "Arrangements & gifts",
          "Store & pricing",
        ].map((s, i) => (
          <button aria-pressed={i === tab} key={i} onClick={() => setTab(i)}>
            {s}
          </button>
        ))}
        <button onClick={() => run()}>Reload</button>
      </div>
      {err && <p role="alert">{err}</p>}
      {tab === 0 && (
        <>
          <input
            placeholder="Filter schedule by date, name or order"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
          {!orders.length && <p>No orders yet.</p>}
          {orders
            .filter((o: any) =>
              [o.id, o.date, o.details.name, ...o.lines.map((l: any) => l.name)]
                .join(" ")
                .toLowerCase()
                .includes(query.toLowerCase()),
            )
            .sort((a: any, b: any) => a.date.localeCompare(b.date))
            .map((o: any) => (
              <details key={o.id}>
                <summary>
                  {o.demo ? "Demo · " : ""}
                  {o.date} · {o.details.name} · {o.details.method} ·{" "}
                  {money(o.total)} · {o.status}
                </summary>
                <div className="ticket stack">
                  <h3>Florist preparation sheet</h3>
                  <code>{o.id}</code>
                  <p>{Object.values(o.details).filter(Boolean).join(" · ")}</p>
                  {o.lines.map((l: any, i: number) => (
                    <div key={i}>
                      <h3>
                        {l.qty} × {l.name} · {l.size}
                      </h3>
                      <p>
                        Each · {l.recipe.join(", ")} {l.extras.join(", ")}
                      </p>
                      {l.design && (
                        <p>
                          {l.design.wrap} wrap · {l.design.color}{" "}
                          {l.design.ribbon} ribbon · {l.design.occasion}
                        </p>
                      )}
                      <p>
                        {l.notes} {l.message && " · Card — " + l.message}
                      </p>
                      <div className="inline">
                        {l.images.map((v: string, j: number) => (
                          <img
                            key={j}
                            width="30%"
                            src={v}
                            alt="Bouquet reference"
                          />
                        ))}
                      </div>
                    </div>
                  ))}
                  <button className="under" onClick={() => window.print()}>
                    Print preparation sheet
                  </button>
                  {!["Awaiting payment", "Expired"].includes(o.status) && (
                    <>
                      <label>
                        Order status
                        <select
                          value={o.status}
                          onChange={(e) =>
                            run("status", { id: o.id, status: e.target.value })
                          }
                        >
                          {[
                            "Confirmed",
                            "Arranging",
                            "Ready for pickup",
                            "Out for delivery",
                            "Completed",
                          ].map((s) => (
                            <option key={s}>{s}</option>
                          ))}
                        </select>
                      </label>
                      <label>
                        Publish finished photo on tracking page
                        <input
                          type="file"
                          accept="image/*"
                          onChange={(e) =>
                            upload(e, (finished) =>
                              run("status", {
                                id: o.id,
                                status: o.status,
                                finished,
                              }),
                            )
                          }
                        />
                      </label>
                      {o.finished && (
                        <img src={o.finished} width="180" alt="Finished" />
                      )}
                    </>
                  )}
                </div>
              </details>
            ))}
        </>
      )}
      {tab === 1 && (
        <>
          {!data.inquiries.length && <p>No inquiries yet.</p>}
          {data.inquiries.map((i: any) => (
            <details key={i.id}>
              <summary>
                {i.handled ? "Handled" : "New"} · {i.mode} · {i.name}
              </summary>
              {Object.entries(i)
                .filter(([k]) => !["id", "photo", "handled"].includes(k))
                .map(([k, v]) => (
                  <p key={k}>
                    {k} — {String(v)}
                  </p>
                ))}
              {i.photo && <img width="300" src={i.photo} alt="Inspiration" />}
              <button
                className="under"
                onClick={() => run("inquiry", { id: i.id })}
              >
                {i.handled ? "Reopen" : "Mark handled"}
              </button>
            </details>
          ))}
        </>
      )}
      {tab === 2 &&
        c.flowers.map((f, i) => (
          <details key={i}>
            <summary>
              {f.name} · {f.stock} stems · {money(f.price)}
            </summary>
            <div className="editor">
              {field(f, "price")}
              {field(f, "stock")}
              {field(f, "season")}
              {field(f, "scent")}
            </div>
            <div className="chips">
              {Object.keys(palette).map((s) => (
                <button
                  key={s}
                  aria-pressed={f.colors.includes(s)}
                  onClick={() => {
                    f.colors = f.colors.includes(s)
                      ? f.colors.filter((x) => x !== s)
                      : [...f.colors, s];
                    redraw();
                  }}
                >
                  {s}
                </button>
              ))}
            </div>
          </details>
        ))}
      {tab === 3 &&
        c.products.map((p, i) => (
          <details key={i}>
            <summary>
              {p.name} · {money(p.price)}
            </summary>
            <div className="editor">
              {field(p, "name")}
              {field(p, "description")}
              {field(p, "price")}
              {field(p, "stock")}
              <label className="inline">
                <input
                  type="checkbox"
                  checked={p.enabled}
                  onChange={() => {
                    p.enabled = !p.enabled;
                    redraw();
                  }}
                />{" "}
                Listed
              </label>
              <img width="95" src={p.image} alt="" />
              <label>
                Replace photo
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) =>
                    upload(e, (img) => {
                      p.image = img;
                      redraw();
                    })
                  }
                />
              </label>
              {!!p.recipe.length &&
                c.flowers.map((f, k) => (
                  <label key={k}>
                    {f.name}
                    <input
                      type="number"
                      min="0"
                      value={p.recipe[k] || 0}
                      onChange={(e) => {
                        p.recipe = c.flowers.map((_, j) =>
                          j === k ? +e.target.value : p.recipe[j] || 0,
                        );
                        redraw();
                      }}
                    />
                  </label>
                ))}
            </div>
          </details>
        ))}
      {tab === 4 && (
        <>
          <div className="editor">
            {[
              "address",
              "hours",
              "contact",
              "story",
              "promo",
              "percent",
              "fee",
              "delivery",
            ].map((k) => field(c, k))}
            {field(c, "zone", "Delivery postal codes, comma separated")}
            {field(c, "closed", "Closed dates, YYYY-MM-DD")}
            {c.packages.map((_, i) =>
              field(
                c.packages,
                i,
                ["Intimate", "Classic", "Signature", "Luxury"][i],
              ),
            )}
            {Object.keys(c.wrap).map((k) => field(c.wrap, k, "Wrap · " + k))}
            {Object.keys(c.ribbon).map((k) =>
              field(c.ribbon, k, "Ribbon · " + k),
            )}
          </div>
          <h3>Florist recommendations</h3>
          {Object.entries(c.rules).map(([k, rule]) => (
            <div key={k} className="chips">
              {k}
              {c.flowers.map((f, i) => (
                <button
                  key={i}
                  aria-pressed={rule.includes(i)}
                  onClick={() => {
                    c.rules[k] = rule.includes(i)
                      ? rule.filter((x) => x !== i)
                      : [...rule, i];
                    redraw();
                  }}
                >
                  {f.name}
                </button>
              ))}
            </div>
          ))}
        </>
      )}
      {tab >= 2 && (
        <button
          className="button full"
          onClick={() => run("config", { config: c, version: data.version })}
        >
          Save catalog and settings
        </button>
      )}
    </section>
  );
}
