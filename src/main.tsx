import { Extras } from "./Extras";
import { useEffect, useState, lazy, Suspense } from "react";
import { createRoot } from "react-dom/client";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  ChevronDown,
  Heart,
  Search,
  ShoppingBag,
  UserRound,
  Truck,
  Flower2,
  X,
  Plus,
  MapPin,
} from "lucide-react";
import {
  Context,
  local,
  item,
  Link,
  Sprig,
  BotanicalSignature,
  Modal,
  Counter,
  Form,
  useShop,
  api,
  compress,
  type Line,
  type Design,
  type Config,
} from "./ui";
import {
  brandName,
  initial,
  occasions,
  counts,
  money,
  sizes,
  price,
  today,
  available,
} from "./catalog.mjs";
import "./style.css";
const Studio = lazy(() => import("./Studio"));
const Admin = lazy(() => import("./Admin"));
const Order = lazy(() => import("./Order"));
const labels = [
  "Shop Flowers",
  "Occasions",
  "Build a Bouquet",
  "Weddings",
  "Sympathy",
  "Our Story",
  "Vases & Gifts",
  "Contact",
];
const urls = [
  "shop",
  "occasions",
  "studio",
  "weddings",
  "shop/4",
  "story",
  "shop/gifts",
  "contact",
];
const occasionUrl = (i: number) => (i === 2 ? "weddings" : "shop/" + i);
const logo = (
  <a href="#home" className="logo">
    <img src="/bloom.svg" alt="" />
    {brandName}
  </a>
);
function Header({ page }: { page: string }) {
  const { bag, open, favs } = useShop(),
    [menu, setMenu] = useState(false);
  const close = () => setMenu(false);
  useEffect(() => {
    window.addEventListener("hashchange", close);
    return () => window.removeEventListener("hashchange", close);
  }, []);
  return (
    <header
      onKeyDown={(e) => {
        if (e.key === "Escape") close();
      }}
    >
      <div className="announce">
        <Truck size={16} /> Local delivery &amp; in-store pickup available
        <a href="#track">
          Track an order <ArrowUpRight size={14} />
        </a>
      </div>
      <div className="navbar">
        {logo}
        <nav aria-label="Main">
          {labels.slice(0, 6).map((l, i) =>
            urls[i] === "occasions" ? (
              <button
                key={i}
                aria-current={page === urls[i] ? "page" : undefined}
                aria-expanded={menu}
                onClick={() => setMenu(!menu)}
              >
                {l}
                <ChevronDown size={14} />
              </button>
            ) : (
              <a
                key={i}
                href={"#" + urls[i]}
                aria-current={page === urls[i] ? "page" : undefined}
                onClick={close}
              >
                {l}
              </a>
            ),
          )}
        </nav>
        <div className="icons">
          {[Search, Heart, UserRound, ShoppingBag].map((Icon, i) => (
            <button
              key={i}
              aria-label={["Search", "Favorites", "Account", "Shopping bag"][i]}
              onClick={() => {
                close();
                open(["search", "favorites", "account", "bag"][i]);
              }}
            >
              <Icon />
              {i === 3 && bag.length > 0 && (
                <b key={bag.length}>{bag.reduce((n, l) => n + l.qty, 0)}</b>
              )}
              {i === 1 && !!favs.length && <b>{favs.length}</b>}
            </button>
          ))}
        </div>
      </div>
      {menu && (
        <>
          <div className="screen" onClick={close} />
          <div className="dropdown" onClick={close}>
            <img src="/images/p5.webp" alt="" />
            <div>
              <Link to="occasions" className="textlink">
                All occasions
              </Link>
              <div className="navitems">
                {occasions.map((l, i) => (
                  <a key={i} href={"#" + occasionUrl(i)}>
                    {l}
                  </a>
                ))}
              </div>
            </div>
          </div>
        </>
      )}
    </header>
  );
}
const slides = [
  {
    img: "hero",
    collection: "The seasonal collection",
    head: (
      <h1>
        Stem <em>Galley</em>
      </h1>
    ),
    body: "Send a hand-tied bouquet or choose each stem yourself in our 3D Floral Studio.",
    product: 0,
  },
  {
    img: "e3",
    collection: "Everyday flowers",
    head: (
      <h1>
        A little joy,
        <br />
        <em>just because.</em>
      </h1>
    ),
    body: "Make an ordinary day sweeter with fresh tulips and a handwritten note.",
    product: 2,
  },
  {
    img: "e1",
    collection: "Weddings & events",
    head: (
      <h1>
        Your day,
        <br />
        <em>in bloom.</em>
      </h1>
    ),
    body: "From a single bridal bouquet to a garden of flowers, let’s plan your wedding together.",
  },
];
function Hero() {
  const { c } = useShop();
  const [slide, set] = useState(0),
    s = slides[slide],
    bouquet = s.product === undefined ? null : c.products[s.product];
  return (
    <section
      className={"hero slide" + slide}
      aria-label="Featured flowers"
      aria-roledescription="carousel"
    >
      <div className="photo" key={s.img}>
        <img
          src={"/images/" + s.img + ".webp"}
          alt=""
          fetchPriority="high"
          decoding="async"
        />
      </div>
      <div className="heroCopy">
        <div aria-live="polite" aria-atomic="true">
          <div key={slide} className="fade">
            <div className="eyebrow">
              <Sprig />
              {s.collection}
            </div>
            {s.head}
            <p>{s.body}</p>
          </div>
        </div>
        <div className="actions">
          <Link to="shop">Shop Flowers</Link>
          <a href="#studio" className="button outline">
            <Flower2 size={20} />
            Build a Bouquet
          </a>
        </div>
      </div>
      <div className="pager">
        <button
          aria-label="Previous slide"
          onClick={() => set((slide + slides.length - 1) % slides.length)}
        >
          <ArrowLeft />
        </button>
        {slides.map(({ collection }, i) => (
          <button
            key={collection}
            aria-label={collection}
            aria-current={slide === i ? "true" : undefined}
            onClick={() => set(i)}
          >
            0{i + 1}
          </button>
        ))}
        <button
          aria-label="Next slide"
          onClick={() => set((slide + 1) % slides.length)}
        >
          <ArrowRight />
        </button>
      </div>
      {(s.product === undefined || bouquet?.enabled) && (
        <a
          className="shopPhoto"
          href={bouquet ? "#product/" + s.product : "#weddings"}
        >
          <div>
            <small>{bouquet ? "Shop this bouquet" : "Explore weddings"}</small>
            {bouquet ? bouquet.name : "Wedding flowers"}
          </div>
          {bouquet && <span>{money(bouquet.price)}</span>}
          <ArrowUpRight size={19} />
        </a>
      )}
    </section>
  );
}
function Occasions({ all = false }) {
  return (
    <section className="section occasion">
      <div className="row sectionTitle">
        <h2>
          Shop by Occasion <Sprig />
        </h2>
        {!all && (
          <Link to="occasions" className="textlink">
            View all occasions
          </Link>
        )}
      </div>
      <div className="occs">
        {[0, 1, 4, 2, 3, 5].map((i) => (
          <a href={"#" + occasionUrl(i)} key={i}>
            <div className="crop">
              <img
                src={"/images/p" + i + ".webp"}
                alt=""
                loading="lazy"
                decoding="async"
              />
            </div>
            {occasions[i]}
          </a>
        ))}
      </div>
      {all && (
        <div className="chips">
          {occasions.slice(6).map((l, i) => (
            <a href={"#shop/" + (i + 6)} key={i}>
              {l}
            </a>
          ))}
        </div>
      )}
    </section>
  );
}
function Feature({ kind }: { kind: number }) {
  const { c } = useShop();
  return (
    <section className={"feature section feature" + kind}>
      <div className="crop">
        <img
          loading="lazy"
          decoding="async"
          src={"/images/e" + [2, 1, 0][kind] + ".webp"}
          alt={
            ["Freshly cut stems", "Garden wedding arch", "Tying a bouquet"][
              kind
            ]
          }
        />
      </div>
      <div>
        <small className="eyebrow">
          <Sprig />
          {["The Floral Studio", "Weddings & events", "Our Story"][kind]}
        </small>
        <h2>
          {
            [
              "Every bouquet starts with a single flower.",
              "Flowers for your wedding day.",
              "From our hands to yours.",
            ][kind]
          }
        </h2>
        <p>
          {
            [
              "Choose your stems, explore colors and turn your bouquet in 3D. Set a budget or start with a single bloom.",
              "Explore palettes, bridal bouquets and floral installations for your celebration.",
              c.story ||
                "In our flower shop, each arrangement begins with fresh stems and a conversation about the person receiving them.",
            ][kind]
          }
        </p>
        <Link to={["studio", "weddings", "contact"][kind]}>
          {
            [
              "Enter the Floral Studio",
              "Plan a consultation",
              "Visit our store",
            ][kind]
          }
        </Link>
        {kind === 0 && (
          <Link to="studio/blush" className="textlink">
            Start with Blush Garden
          </Link>
        )}
      </div>
    </section>
  );
}
function Home() {
  return (
    <>
      <Hero />
      <Occasions />
      <Feature kind={0} />
      <section className="section">
        <div className="row sectionTitle">
          <h2>
            Best Sellers <Sprig />
          </h2>
          <Link className="textlink" to="shop">
            Shop all
          </Link>
        </div>
        <Cards ids={[0, 1, 2, 3]} />
      </section>
      <section className="section budgets">
        <h2>Shop by Budget</h2>
        <div className="chips">
          {[30, 50, 75, 100].map((n) => (
            <a key={n} href={"#shop/u" + n}>
              Under ${n}
            </a>
          ))}
          <a href="#shop/luxury">Luxury arrangements</a>
          <a href="#studio/budget">Design to my budget</a>
        </div>
      </section>
      <Feature kind={1} />
      <Feature kind={2} />
    </>
  );
}
function Like({ i }: { i: number }) {
  const { like, favs } = useShop();
  return (
    <button
      aria-label="Favorite"
      aria-pressed={favs.includes(i)}
      className="like"
      onClick={() => like(i)}
    >
      <Heart size={19} fill={favs.includes(i) ? "currentColor" : "none"} />
    </button>
  );
}
function Cards({ ids }: { ids: number[] }) {
  const { c, add } = useShop();
  return (
    <div className="products">
      {ids
        .filter((i) => c.products[i]?.enabled)
        .map((i) => {
          const p = c.products[i];
          return (
            <article key={i}>
              <a href={"#product/" + i}>
                <div className="crop">
                  <img loading="lazy" decoding="async" src={p.image} alt={p.name} />
                </div>
                <h3>{p.name}</h3>
              </a>
              <Like i={i} />
              <div className="row">
                <div>
                  {p.recipe.length ? "From " : ""}
                  {money(p.price)}
                  {p.recipe.length > 0 && (
                    <span className="meta">{p.tone} · 3 sizes</span>
                  )}
                </div>
                <button
                  className="quick"
                  disabled={!available(c, p)}
                  onClick={() => add(item(i))}
                >
                  {available(c, p) ? (
                    <>
                      <Plus size={16} /> Add
                    </>
                  ) : (
                    "Sold out"
                  )}
                </button>
              </div>
            </article>
          );
        })}
    </div>
  );
}
function OccasionTabs({ selected }: { selected: number }) {
  const [expanded, setExpanded] = useState(false);
  return (
    <div className="chips occasionTabs" role="group" aria-label="Shop by occasion">
      <a href="#shop" aria-current={selected === -1 ? "page" : undefined}>
        All Flowers
      </a>
      {occasions.map((name, i) =>
        i < 6 || expanded || selected === i ? (
          <a
            key={name}
            href={"#shop/" + i}
            aria-current={selected === i ? "page" : undefined}
          >
            {name}
          </a>
        ) : null,
      )}
      <button aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
        {expanded ? "Fewer occasions" : "More occasions"}
        <ChevronDown size={15} />
      </button>
    </div>
  );
}
function Catalog({ filter }: { filter?: string }) {
  const { c } = useShop(),
    [sort, setSort] = useState("Featured"),
    [budget, setBudget] = useState(
      filter?.startsWith("u") ? +filter.slice(1) : 0,
    );
  const gifts = filter === "gifts",
    index = filter && occasions[Number(filter)] ? Number(filter) : -1,
    collection =
      gifts || filter === "luxury" || filter === "best"
        ? "shop/" + filter
        : "shop";
  let ids = c.products
    .map((_, i) => i)
    .filter((i) => {
      const p = c.products[i];
      return (
        p.enabled &&
        !!p.recipe.length !== gifts &&
        (index === -1 || p.tags.includes(index)) &&
        (!budget || p.price < budget) &&
        (filter !== "luxury" || p.price >= 100) &&
        (filter !== "best" || i < 4)
      );
    });
  if (sort !== "Featured")
    ids.sort(
      (a, b) =>
        (c.products[a].price - c.products[b].price) *
        (sort === "Price low to high" ? 1 : -1),
    );
  return (
    <section className={"section page " + (index === 4 ? "quiet" : "")}>
      <BotanicalSignature />
      <h1>
        {occasions[index] ||
          (gifts
            ? "Vases & Gifts"
            : filter === "luxury"
              ? "Luxury Arrangements"
              : filter === "best"
                ? "Best Sellers"
                : "Shop Flowers")}
      </h1>
      {!gifts && <OccasionTabs selected={index} />}
      {index === 4 && (
        <p>
          Send comfort with gentle whites and greens. For funeral home delivery,
          include the service time and location at checkout.{" "}
          <a className="under" href="#contact">
            Contact our florist
          </a>{" "}
          for help.
        </p>
      )}
      <div className="filters catalogFilters">
        <select
          aria-label="Collection"
          value={collection}
          onChange={(e) => (location.hash = e.target.value)}
        >
          <option value="shop">All collections</option>
          <option value="shop/best">Best sellers</option>
          <option value="shop/luxury">Luxury arrangements</option>
          <option value="shop/gifts">Vases & Gifts</option>
          <option value="surprise">Surprise me</option>
        </select>
        <select
          aria-label="Budget"
          value={budget}
          onChange={(e) => setBudget(+e.target.value)}
        >
          <option value="0">All prices</option>
          {[30, 50, 75, 100, 200].map((n) => (
            <option key={n} value={n}>
              Under ${n}
            </option>
          ))}
        </select>
        <span role="status">
          {ids.length} {ids.length === 1 ? "result" : "results"}
        </span>
        <select
          aria-label="Sort"
          value={sort}
          onChange={(e) => setSort(e.target.value)}
        >
          {["Featured", "Price low to high", "Price high to low"].map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </div>
      {ids.length ? (
        <Cards ids={ids} />
      ) : (
        <p>
          No matches. Try a higher budget or{" "}
          <a className="under" href="#studio/budget">
            design your own
          </a>
          .
        </p>
      )}
    </section>
  );
}
function Product({ id }: { id: number }) {
  const { c, add } = useShop(),
    p = c.products[id],
    [l, set] = useState(item(id)),
    [view, change] = useState(0);
  if (!p?.enabled) return <Catalog filter="all" />;
  const flowers = !!p.recipe.length,
    custom =
      flowers &&
      (id < 10 || id >= 22) &&
      counts(p, l.size).reduce((n: number, m: number) => n + m, 0) <= 36;
  const alt = /\/p[0-8]\.webp$/.test(p.image)
    ? p.image.replace("/p", "/a")
    : "";
  const views = alt
    ? ["Full arrangement", "Close-up"]
    : ["Full view", "Detail"];
  return (
    <section className="section detail">
      <div>
        <div className="crop">
          <img
            src={!view && alt ? alt : p.image}
            style={{ transform: "scale(" + (view && !alt ? 1.55 : 1) + ")" }}
            alt={p.name}
          />
          <Like i={id} />
        </div>
        <div className="filters">
          {views.map((n, i) => (
            <button
              key={i}
              className={view === i ? "under" : ""}
              onClick={() => change(i)}
            >
              {n}
            </button>
          ))}
        </div>
      </div>
      <div className="stack">
        <a href={"#shop" + (flowers ? "" : "/gifts")}>← Back to shop</a>
        <h1>{p.name}</h1>
        <h3>{money(price(c, l))}</h3>
        <p>{p.description}</p>
        {flowers && (
          <>
            <div className="chips">
              {sizes.map((s, i) => (
                <button
                  key={i}
                  aria-pressed={l.size === i}
                  onClick={() => set({ ...l, size: i })}
                >
                  {s}
                </button>
              ))}
            </div>
            <p>
              {p.recipe
                .map((n, i) => (n ? c.flowers[i].name : null))
                .filter(Boolean)
                .join(" · ")}{" "}
              · Approx.{" "}
              {Math.round(
                (id >= 19 && id <= 21 ? 4 : id >= 14 && id <= 18 ? 25 : 12) *
                  [1, 1.25, 1.5][l.size],
              )}
              ″ wide
            </p>
            <details>
              <summary>Finishing touches & gifts</summary>
              <Extras
                extras={l.extras}
                set={(extras) => set({ ...l, extras })}
              />
            </details>
            <label>
              {p.tags.includes(3)
                ? "School colors, ribbon & wrapping"
                : "Ribbon text & special requests"}
              <input
                value={l.notes}
                onChange={(e) => set({ ...l, notes: e.target.value })}
              />
            </label>
          </>
        )}
        <label>
          {p.tags.includes(4)
            ? "Condolence card"
            : id === 28
              ? "Ribbon text"
              : "Gift message"}
          <textarea
            maxLength={350}
            placeholder="Add a handwritten note"
            value={l.message}
            onChange={(e) => set({ ...l, message: e.target.value })}
          />
        </label>
        <button
          className="button"
          disabled={!available(c, p, l.size)}
          onClick={() => add(l)}
        >
          {available(c, p, l.size)
            ? "Add to Bag · " + money(price(c, l))
            : "Currently unavailable"}{" "}
          <ShoppingBag size={18} />
        </button>
        {custom && (
          <a
            className="button outline"
            href={"#studio/" + id + "/" + l.size}
            onClick={() =>
              sessionStorage.setItem("transfer", JSON.stringify(l))
            }
          >
            <Flower2 size={19} /> Customize This Bouquet
          </a>
        )}
        <details>
          <summary>Delivery, pickup & care</summary>
          <p>
            Choose a date at checkout. {c.zone || "Local delivery"} or store
            pickup.{" "}
            {flowers &&
              "Trim stems, refresh the water daily and keep away from direct sun. Natural flowers may vary."}
          </p>
        </details>
      </div>
    </section>
  );
}
function Contact({ mode }: { mode: string }) {
  const { c, add } = useShop(),
    w = mode === "weddings",
    surprise = mode === "surprise",
    [theme, set] = useState(0),
    [pack, choose] = useState(0);
  return (
    <section className="section detail">
      <div>
        <img
          src={
            "/images/" +
            (w ? ["e1", "p2", "p8"][theme] : surprise ? "e3" : "e0") +
            ".webp"
          }
          alt=""
        />
        {w && (
          <>
            <div className="chips">
              {["Garden whites", "Soft blush", "Autumn wine"].map((t, i) => (
                <button
                  key={i}
                  aria-pressed={i === theme}
                  onClick={() => set(i)}
                >
                  {t}
                </button>
              ))}
            </div>
            <p>
              {
                [
                  "Ivory spring roses and eucalyptus",
                  "Blush peonies and summer roses",
                  "Red roses and deep seasonal accents",
                ][theme]
              }
            </p>
          </>
        )}
        {!w && !surprise && (
          <p>
            {[c.address, c.hours, c.contact, c.zone]
              .filter(Boolean)
              .join(" · ") ||
              "For directions, opening hours or delivery questions, send an inquiry to the shop."}
          </p>
        )}
      </div>
      <div>
        <BotanicalSignature />
        <h1>
          {w ? "Wedding flowers" : surprise ? "Surprise me" : "Visit our store"}
        </h1>
        {w && (
          <div className="packages">
            {["Intimate", "Classic", "Signature", "Luxury"].map((n, i) => (
              <button
                aria-pressed={pack === i}
                onClick={() => choose(i)}
                key={i}
              >
                {n} · from {money(c.packages[i])}
              </button>
            ))}
            <p>
              {
                [
                  "Bridal bouquet and boutonniere",
                  "Wedding party bouquets and table centerpieces",
                  "Wedding party, ceremony arch and aisle flowers",
                  "Full ceremony and reception with custom installations",
                ][pack]
              }
            </p>
            <h3>Request a consultation</h3>
          </div>
        )}
        {surprise && (
          <p>
            Choose a budget and tell us who it’s for. Our florist will
            reinterpret a seasonal bouquet using your notes.
          </p>
        )}
        <Form
          button={
            surprise
              ? "Add to Bag"
              : w
                ? "Request consultation"
                : "Send inquiry"
          }
          send={async (data) => {
            if (surprise) {
              add({
                ...item(+data.budget),
                notes:
                  "Designer’s choice · " + data.occasion + " · " + data.message,
              });
              return;
            }
            if (data.photo?.size) data.photo = await compress(data.photo);
            else delete data.photo;
            await api("inquiry", {
              ...data,
              mode,
              ...(w
                ? {
                    theme: ["Garden whites", "Soft blush", "Autumn wine"][
                      theme
                    ],
                    package: c.packages[pack],
                  }
                : {}),
            });
          }}
        >
          {surprise ? (
            <>
              <label>
                Budget
                <select name="budget">
                  {[6, 2, 0, 7].map((i) => (
                    <option key={i} value={i}>
                      {money(c.products[i].price)}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Occasion
                <select name="occasion">
                  {occasions.map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </label>
            </>
          ) : (
            <>
              <label>
                Name
                <input name="name" required />
              </label>
              <label>
                Email
                <input name="email" type="email" required />
              </label>
            </>
          )}
          {w && (
            <>
              <label>
                Wedding date
                <input name="date" type="date" required min={today()} />
              </label>
              {["Venue", "Guest count", "Preferred colors", "Budget"].map(
                (n) => (
                  <label key={n}>
                    {n}
                    <input name={n} />
                  </label>
                ),
              )}
              <label>
                Inspiration photo
                <input name="photo" type="file" accept="image/*" />
              </label>
            </>
          )}
          <label>
            {surprise ? "Recipient, preferences and colors" : "Message"}
            <textarea name="message" required={!w} />
          </label>
        </Form>
      </div>
    </section>
  );
}
function Account() {
  const { user, refresh, open } = useShop(),
    [register, set] = useState(false),
    [orders, history] = useState<any[]>([]);
  useEffect(() => {
    if (user) api("history").then(history);
  }, [user]);
  return (
    <>
      {user ? (
        <>
          <p>{user}</p>
          <button
            className="under"
            onClick={async () => {
              await api("logout", {});
              refresh();
              open("");
            }}
          >
            Sign out
          </button>
          <h3>Your orders</h3>
          {orders.map((o) => (
            <a className="line" href={"#order/" + o.id} key={o.id}>
              {o.date} · {money(o.total)} · {o.status}
            </a>
          ))}
          {!orders.length && <p>No orders yet.</p>}
        </>
      ) : (
        <>
          <Form
            button={register ? "Create account" : "Sign in"}
            send={async (d) => {
              await api(register ? "register" : "login", d);
              refresh();
              open("");
            }}
          >
            <label>
              Email
              <input type="email" name="email" required />
            </label>
            <label>
              Password
              <input
                name="password"
                type="password"
                minLength={10}
                placeholder="At least 10 characters"
                required
              />
            </label>
          </Form>
          <button className="under" onClick={() => set(!register)}>
            {register
              ? "Already have an account? Sign in"
              : "Create an account"}
          </button>
        </>
      )}
      <hr />
      <Link to="track" className="textlink">
        Track an order
      </Link>
    </>
  );
}
function Drawer({ type }: { type: string }) {
  const { c, bag, setBag, open, favs, saved, save } = useShop(),
    [q, setQ] = useState("");
  const ids =
    type === "favorites"
      ? favs
      : c.products
          .map((_, i) => i)
          .filter((i) => {
            const p = c.products[i];
            return (
              p.name +
              " " +
              p.description +
              " " +
              p.tags.map((t) => occasions[t]).join(" ")
            )
              .toLowerCase()
              .includes(q.toLowerCase());
          });
  return (
    <Modal
      name={
        (
          {
            guide: "How it works",
            search: "Search",
            account: "My account",
            favorites: "Favorites",
            bag: "Shopping bag",
          } as any
        )[type]
      }
    >
      {type === "guide" && (
        <div className="guide">
          <h3>1. Choose your flowers</h3>
          <p>
            Start with three roses or use <b>Clear bouquet</b> to begin from
            scratch. Select a color dot to preview that shade in the photo,
            then click the photo or + to add a
            stem. Use − beside the photo to remove the last stem you added of
            that kind.
          </p>
          <h3>2. Shape your bouquet</h3>
          <p>
            Drag a flower head to move it. Select one to remove or replace it. Drag
            the empty space to turn the bouquet and use + and − to
            zoom. The style menu rearranges all the stems.
          </p>
          <h3>3. Set a budget, if you like</h3>
          <p>
            <b>Budget</b> creates a new mix using your amount, colors and
            occasion. To keep your stems and add to them, choose{" "}
            <b>Finish it for me</b> in your bouquet details.
          </p>
          <h3>4. Add the finishing touches</h3>
          <p>
            When the flowers are ready, select <b>Continue to wrapping</b>. Choose
            paper, ribbon and a card, or leave the stems bare.{" "}
            <b>Back to flowers</b> hides the wrapping while you edit and keeps
            your choices. Use <b>Preview bouquet</b> to check each angle and add
            it to your bag.
          </p>
          <button className="button" onClick={() => open("")}>
            Back to my bouquet
          </button>
        </div>
      )}
      {type === "account" && <Account />}
      {type === "search" && (
        <input
          autoFocus
          type="search"
          placeholder="Search flowers, gifts or occasions"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
      )}
      {type === "favorites" &&
        saved.map((d, i) => (
          <div key={i} className="line">
            <a href={"#studio/saved/" + i}>
              {d.style} · {d.stems.length} stems ·{" "}
              {money(price(c, { design: d }))}
            </a>
            <button
              aria-label="Delete design"
              onClick={() => save(saved.filter((_, j) => i !== j))}
            >
              <X size={18} />
            </button>
          </div>
        ))}
      {["search", "favorites"].includes(type) && (
        <>
          {ids.map((i) => (
            <a key={i} className="line" href={"#product/" + i}>
              <img loading="lazy" decoding="async" src={c.products[i].image} alt="" />
              {c.products[i].name}
              <span>{money(c.products[i].price)}</span>
            </a>
          ))}
          {!ids.length && (type === "search" || !saved.length) && (
            <p>
              {type === "favorites"
                ? "Select a heart or save a studio design to see it here."
                : "No matches found."}
            </p>
          )}
        </>
      )}
      {type === "bag" && (
        <>
          {bag.map((l, i) => (
            <div className="line" key={i}>
              <img
                src={
                  l.images?.[0] || c.products[l.id]?.image || "/images/e2.webp"
                }
                alt=""
              />
              <div>
                {l.design
                  ? l.design.style + " · " + l.design.stems.length + " stems"
                  : c.products[l.id].name +
                    (c.products[l.id].recipe.length
                      ? " · " + sizes[l.size]
                      : "")}
                <Counter
                  n={l.qty}
                  change={(qty) =>
                    setBag(
                      bag
                        .map((x, j) =>
                          i === j ? { ...l, qty: Math.min(qty, 20) } : x,
                        )
                        .filter((x) => x.qty),
                    )
                  }
                />
              </div>
              <span>{money(price(c, l) * l.qty)}</span>
              <button
                aria-label="Remove"
                onClick={() => setBag(bag.filter((_, j) => i !== j))}
              >
                <X size={16} />
              </button>
            </div>
          ))}
          {bag.length ? (
            <>
              <h3 className="row">
                Subtotal{" "}
                <span>
                  {money(bag.reduce((n, l) => n + price(c, l) * l.qty, 0))}
                </span>
              </h3>
              <Link to="checkout" className="button full">
                Checkout
              </Link>
              <button className="under" onClick={() => open("")}>
                Continue shopping
              </button>
            </>
          ) : (
            <>
              <p>Your shopping bag is empty.</p>
              <Link to="shop">Shop Flowers</Link>
            </>
          )}
        </>
      )}
    </Modal>
  );
}
function App() {
  const [ready, loaded] = useState(false);
  const [route, go] = useState(location.hash.slice(1)),
    [page, param, arg] = route.split("/"),
    [panel, open] = useState(""),
    [notification, notify] = useState(""),
    [state, setState] = useState<{ c: Config; user: string; demo: boolean }>({
      c: initial,
      user: "",
      demo: true,
    });
  const [bag, setBag] = local<Line[]>("fs.cart", []),
    [favs, favorite] = local<number[]>("fs.hearts", []),
    [saved, save] = local<Design[]>("fs.saved", []);
  const refresh = () => {
    api("store")
      .then(setState)
      .catch(() => notify("Could not reach the shop. Please reload."))
      .finally(() => loaded(true));
  };
  useEffect(() => {
    refresh();
    function visit() {
      open("");
      go(location.hash.slice(1));
      window.scrollTo(0, 0);
      refresh();
    }
    window.addEventListener("hashchange", visit);
    const samePage = (e: MouseEvent) => {
      if ((e.target as Element).closest("a")?.hash === location.hash) {
        open("");
        window.scrollTo(0, 0);
      }
    };
    document.addEventListener("click", samePage);
    return () => {
      window.removeEventListener("hashchange", visit);
      document.removeEventListener("click", samePage);
    };
  }, []);
  useEffect(() => {
    if (notification) {
      const t = setTimeout(() => notify(""), 3200);
      return () => clearTimeout(t);
    }
  }, [notification]);
  useEffect(() => {
    const title = !page || page === "home"
      ? "Stem Galley"
      : page === "product"
        ? state.c.products[+param]?.name
        : labels[urls.indexOf(route)] || labels[urls.indexOf(page)];
    document.title = title ? `${title} | ${brandName}` : brandName;
  }, [route, state]);
  const { c } = state;
  return (
    <Context.Provider
      value={{
        ...state,
        refresh,
        notify,
        bag,
        setBag,
        saved,
        save,
        add: (l) => {
          try {
            setBag([...bag, l]);
            open("bag");
          } catch {
            notify("Storage full. Remove an item from the bag and retry.");
          }
        },
        favs,
        like: (i) =>
          favorite(
            favs.includes(i) ? favs.filter((x) => x !== i) : [i, ...favs],
          ),
        open,
      }}
    >
      <Header page={route === "shop/4" ? route : page} />
      <main key={route}>
        <Suspense fallback={<p className="section">Opening the atelier…</p>}>
          {page === "shop" ? (
            <Catalog filter={param} />
          ) : page === "product" ? (
            <Product id={+param} />
          ) : page === "occasions" ? (
            <Occasions all />
          ) : page === "story" ? (
            <Feature kind={2} />
          ) : ["contact", "weddings", "surprise"].includes(page) ? (
            <Contact mode={page} />
          ) : page === "studio" ? (
            ready && <Studio param={param} arg={arg} />
          ) : page === "admin" ? (
            <Admin />
          ) : ["checkout", "order", "track"].includes(page) ? (
            <Order page={page} id={param} />
          ) : (
            <Home />
          )}
        </Suspense>
      </main>
      {page !== "studio" && (
        <footer>
          {logo}
          <div>
            {labels.map((n, i) => (
              <a key={i} href={"#" + urls[i]}>
                {n}
              </a>
            ))}
            <a href="#track">Track an order</a>
            <a href="#surprise">Surprise me</a>
          </div>
          <div>
            <a href="#contact" className="inline">
              <MapPin size={16} /> Visit our store
            </a>
            {[c.address, c.hours, c.contact, c.zone]
              .filter(Boolean)
              .map((v) => (
                <span key={v}>{v}</span>
              ))}
            <span>Local delivery &amp; in-store pickup</span>
          </div>
        </footer>
      )}
      {panel && <Drawer key={panel} type={panel} />}
      {notification && (
        <div role="status" className="toast">
          {notification}
        </div>
      )}
    </Context.Provider>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
