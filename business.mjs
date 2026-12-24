import {
  counts,
  price,
  extrasIds,
  styles,
  palette,
  title,
  sizes,
  today,
} from "./src/catalog.mjs";
export const valid = (ok, msg = "Please check your order details.") => {
  if (!ok) throw Object.assign(new Error(msg), { public: true });
};
const int = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;
const text = (v) =>
  typeof v === "string" && v.trim().length > 0 && v.length < 500;
export const emailOk = (v) => text(v) && /^\S+@\S+\.\S+$/.test(v);
export const photo = (v) =>
  typeof v === "string" &&
  v.length < 1000000 &&
  /^data:image\/jpeg;base64,[a-zA-Z0-9+/=]+$/.test(v);
export function validateConfig(c, old) {
  valid(
    c.flowers.length === old.flowers.length &&
      c.products.length === old.products.length,
  );
  for (const f of [...c.flowers, ...c.products])
    valid(
      text(f.name) &&
        Number.isFinite(f.price) &&
        f.price > 0 &&
        int(f.stock, 0, 1000000),
      "Check price and stock.",
    );
  for (const f of c.flowers)
    valid(
      f.colors.length && f.colors.every((v) => Object.hasOwn(palette, v)),
      "Choose at least one color.",
    );
  for (const p of c.products)
    valid(
      p.recipe.length <= c.flowers.length &&
        p.recipe.every((v) => int(v, 0, 100)) &&
        (photo(p.image) || /^\/images\/[a-z0-9]+\.webp$/.test(p.image)),
      "Check the product recipe or image.",
    );
  for (const rule of Object.values(c.rules))
    valid(rule.length && rule.every((v) => int(v, 0, c.flowers.length - 1)));
  for (const v of [
    c.fee,
    c.delivery,
    ...c.packages,
    ...Object.values(c.wrap),
    ...Object.values(c.ribbon),
  ])
    valid(Number.isFinite(v) && v >= 0);
  valid(int(c.percent, 0, 99), "Discount must be between 0 and 99%.");
}
export function quote(c, body) {
  const { bag, promo = "", details } = body;
  valid(
    Array.isArray(bag) && int(bag.length, 1, 50),
    "Your bag is empty or too large.",
  );
  const flowers = c.flowers.map(() => 0),
    products = c.products.map(() => 0);
  let subtotal = 0;
  const lines = bag.map((l) => {
    valid(int(l.qty, 1, 20) && int(l.size, 0, 2));
    const d = l.design,
      stems = [];
    if (d) {
      valid(
        Array.isArray(d.stems) &&
          int(d.stems.length, 1, 36) &&
          styles.includes(d.style) &&
          Object.hasOwn(c.wrap, d.wrap) &&
          Object.hasOwn(c.ribbon, d.ribbon) &&
          Object.hasOwn(palette, d.color),
        "Check the bouquet finish.",
      );
      valid(
        d.style !== "Single Variety" ||
          new Set(d.stems.map((s) => s.kind)).size === 1,
      );
      for (const s of d.stems) {
        valid(
          int(s.kind, 0, c.flowers.length - 1) &&
            c.flowers[s.kind].colors.includes(s.color),
          "That flower color is unavailable.",
        );
        if (s.x != null)
          valid(
            [s.x, s.y, s.z].every(
              (n) => Number.isFinite(n) && Math.abs(n) <= 3.5,
            ),
          );
        flowers[s.kind] += l.qty;
        stems.push(s.color + " " + c.flowers[s.kind].name);
      }
      valid(
        l.images?.length === 3 && l.images.every(photo),
        "The florist needs three design views. Please open Preview and add again.",
      );
    } else {
      valid(int(l.id, 0, c.products.length - 1));
      const p = c.products[l.id];
      valid(p.recipe.length || l.size === 0);
      products[l.id] += l.qty;
      counts(p, l.size).forEach((n, i) => {
        flowers[i] += n * l.qty;
        for (let j = 0; j < n; j++) stems.push(c.flowers[i].name);
      });
    }
    const extras = (d || l).extras;
    valid(
      Array.isArray(extras) &&
        extras.length <= extrasIds.length &&
        new Set(extras).size === extras.length,
    );
    for (let i of extras) {
      valid(extrasIds.includes(i));
      products[i] += l.qty;
    }
    const amount = price(c, l);
    valid(Number.isFinite(amount) && amount > 0);
    subtotal += Math.round(amount * 100) * l.qty;
    return {
      name: title(c, l),
      size: d ? d.style : stems.length ? sizes[l.size] : "",
      qty: l.qty,
      amount,
      design: d || null,
      images: d ? l.images : [],
      message: String(l.message || ""),
      notes: String(l.notes || ""),
      extras: extras.map((i) => c.products[i].name),
      recipe: [...new Set(stems)].map(
        (k) => stems.filter((x) => x === k).length + " × " + k,
      ),
    };
  });
  for (let [i, n] of flowers.entries())
    valid(
      n <= c.flowers[i].stock,
      c.flowers[i].name + " is short on stock. Reduce the number of stems.",
    );
  for (let [i, n] of products.entries())
    if (n)
      valid(
        n <= c.products[i].stock && c.products[i].enabled,
        c.products[i].name + " is unavailable.",
      );
  valid(
    !promo ||
      (c.promo && promo.trim().toUpperCase() === c.promo.trim().toUpperCase()),
    "Discount code not recognized.",
  );
  const delivery = details.method === "Delivery";
  valid(delivery || details.method === "Pickup");
  valid(
    text(details.name) && text(details.phone) && emailOk(details.email),
    "Check your contact information.",
  );
  valid(
    /^\d{4}-\d{2}-\d{2}$/.test(details.date) &&
      Number.isFinite(Date.parse(details.date)) &&
      new Date(details.date).toISOString().startsWith(details.date) &&
      details.date >= today() &&
      !c.closed.includes(details.date),
    "Please choose an available date.",
  );
  if (delivery) {
    valid(
      text(details.address) && text(details.zip) && text(details.recipient),
      "Enter a complete delivery address.",
    );
    valid(
      !c.zone || c.zone.split(/[,\s]+/).includes(details.zip.trim()),
      "This postal code is outside our delivery area.",
    );
  }
  const discount = promo ? Math.round((subtotal * c.percent) / 100) : 0;
  const cents =
    subtotal - discount + (delivery ? Math.round(c.delivery * 100) : 0);
  valid(cents >= 50 && cents <= 99999999);
  return {
    lines,
    total: cents / 100,
    discount: discount / 100,
    details,
    date: details.date,
    stock: { flowers, products },
  };
}
export function reserve(c, stock, sign = -1) {
  for (let field of ["flowers", "products"])
    stock[field].forEach((n, i) => (c[field][i].stock += sign * n));
}
