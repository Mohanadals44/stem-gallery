export const brandName = "Stem Gallery";
export const palette = {
  Blush: "#f6b5a8",
  Ivory: "#fff7e3",
  Peach: "#ffad88",
  Red: "#b51838",
  Lilac: "#c296cf",
  Gold: "#ffc74c",
  Sage: "#85a080",
};
export const occasions = [
  "Birthday",
  "Romance",
  "Weddings",
  "Graduation & Prom",
  "Sympathy",
  "Just Because",
  "Anniversary",
  "Thinking of You",
  "Congratulations",
  "Get Well Soon",
  "Thank You",
  "I’m Sorry",
  "Friendship",
  "New Baby",
  "Mother’s Day",
  "Valentine’s Day",
];
export const styles = [
  "Classic Round",
  "Garden Style",
  "Hand-Tied",
  "Cascading",
  "Minimalist",
  "Wildflower",
  "Luxury Dome",
  "Asymmetrical",
  "Single Variety",
  "Vase Arrangement",
  "Flower Box",
];
export const sizes = ["Standard", "Deluxe", "Premium"];
export const initial = {
  flowers: [
    {
      name: "Rose",
      price: 4,
      colors: ["Blush", "Ivory", "Peach", "Red"],
      role: "Focal",
      season: "All year",
      size: "Medium",
      scent: "Fragrant",
      stock: 180,
    },
    {
      name: "Tulip",
      price: 3,
      colors: ["Blush", "Lilac", "Ivory", "Red"],
      role: "Supporting",
      season: "Spring",
      size: "Medium",
      scent: "Light",
      stock: 100,
    },
    {
      name: "Peony",
      price: 8,
      colors: ["Blush", "Ivory", "Red"],
      role: "Focal",
      season: "Spring",
      size: "Large",
      scent: "Fragrant",
      stock: 80,
    },
    {
      name: "Daisy",
      price: 2.5,
      colors: ["Ivory", "Gold", "Blush"],
      role: "Filler",
      season: "Summer",
      size: "Small",
      scent: "Light",
      stock: 200,
    },
    {
      name: "Eucalyptus",
      price: 2.5,
      colors: ["Sage"],
      role: "Greenery",
      season: "All year",
      size: "Small",
      scent: "Fragrant",
      stock: 100,
    },
    {
      name: "Sunflower",
      price: 4.5,
      colors: ["Gold"],
      role: "Focal",
      season: "Summer",
      size: "Large",
      scent: "Light",
      stock: 75,
    },
    {
      name: "Baby’s Breath",
      price: 2,
      colors: ["Ivory", "Blush"],
      role: "Filler",
      season: "All year",
      size: "Small",
      scent: "Light",
      stock: 100,
    },
    {
      name: "Spray Rose",
      price: 5,
      colors: ["Blush", "Ivory", "Peach", "Red"],
      role: "Supporting",
      season: "All year",
      size: "Small",
      scent: "Light",
      stock: 70,
    },
    {
      name: "Hydrangea",
      price: 7,
      colors: ["Ivory", "Blush"],
      role: "Focal",
      season: "Summer",
      size: "Large",
      scent: "Light",
      stock: 48,
    },
    {
      name: "Snapdragon",
      price: 3,
      colors: ["Ivory", "Blush", "Peach"],
      role: "Supporting",
      season: "Spring",
      size: "Medium",
      scent: "Light",
      stock: 66,
    },
    {
      name: "Astilbe",
      price: 3.5,
      colors: ["Blush", "Ivory"],
      role: "Filler",
      season: "Summer",
      size: "Small",
      scent: "Light",
      stock: 54,
    },
  ],
  products: [],
  wrap: {
    Bare: 0,
    Kraft: 3,
    Ivory: 4,
    Blush: 4,
    Black: 6,
    Translucent: 5,
    Layered: 7,
    Fabric: 9,
  },
  ribbon: { None: 0, Satin: 2, Silk: 5, Velvet: 4, Twine: 1 },
  packages: [350, 850, 1500, 3000],
  delivery: 9,
  zone: "",
  hours: "",
  address: "",
  contact: "",
  story: "",
  promo: "",
  percent: 10,
  closed: "",
  fee: 0,
  rules: {
    "Graduation & Prom": [5, 3, 4, 0],
    Romance: [0, 2, 4],
    Sympathy: [0, 1, 4],
    Birthday: [2, 3, 1, 4],
    Default: [0, 2, 3, 4, 1],
  },
};
function add(name, price, image, recipe, tags, description, tone = "Blush") {
  initial.products.push({
    name,
    price,
    image: "/images/" + image + ".webp",
    recipe,
    tags,
    description,
    tone,
    enabled: true,
    stock: 50,
  });
}
add(
  "The Garden Muse",
  78,
  "p6",
  [4, 0, 3, 0, 3],
  [0, 5, 6, 7, 10, 13, 14],
  "Peach garden roses and cloudlike peonies, softened with eucalyptus and finished in folded ivory paper.",
  "Peach",
);
add(
  "Love Letter",
  65,
  "p1",
  [12],
  [1, 6, 11, 15],
  "Velvet red roses with a romantic blush accent, gathered close for an intimate gift.",
  "Red",
);
add(
  "Morning Light",
  45,
  "e3",
  [0, 5, 0, 5, 3],
  [0, 5, 7, 9, 10, 12, 13, 14],
  "A cheerful hand-tied bunch of tulips and daisies with a soft finish.",
);
add(
  "Lilac Hour",
  38,
  "p5",
  [0, 10],
  [0, 5, 7, 9, 12, 14],
  "A graceful armful of tulips in the softest shades of lilac and pink.",
  "Lilac",
);
add(
  "Birthday Confetti",
  55,
  "p0",
  [3, 0, 0, 7],
  [0, 3, 8, 12],
  "A sunny mix of garden roses, bright daisies and seasonal accents.",
  "Peach",
);
add(
  "Quiet Grace",
  75,
  "p4",
  [5, 3, 0, 2, 3],
  [4, 7, 9, 11],
  "Ivory roses, tulips and soft foliage, arranged with care.",
  "Ivory",
);
add(
  "Little Blush",
  25,
  "s8",
  [3, 0, 0, 1, 1],
  [0, 3, 5, 10, 12],
  "A petite posy of pink roses with a daisy and a sprig of green.",
);
add(
  "Velvet Evening",
  215,
  "p8",
  [5, 0, 14, 0, 5],
  [0, 1, 6, 15],
  "A generous display of peonies and garden roses in layers of wine and blush.",
  "Red",
);
add(
  "With Honors",
  49,
  "p3",
  [0, 0, 0, 6, 3, 3],
  [3, 8],
  "Golden daisies, greenery and seasonal sunflowers for a proud moment.",
  "Gold",
);
add(
  "Bridal Garden",
  135,
  "p2",
  [12, 0, 3, 3, 4],
  [2, 6],
  "A trailing garden bouquet of pale roses and soft foliage.",
  "Ivory",
);
[
  "Ceramic Vase",
  "Fluted Glass Vase",
  "Artisan Chocolates",
  "Linen Candle",
].forEach((n, i) =>
  add(
    n,
    [29, 19, 18, 24][i],
    "f" + (5 + i),
    [],
    [],
    [
      "Ribbed ivory stoneware.",
      "Fluted glass that catches the light.",
      "A selection of chocolate bonbons.",
      "A softly scented candle in frosted glass.",
    ][i],
  ),
);
[
  "Memorial Basket",
  "Standing Spray",
  "Funeral Wreath",
  "Casket Spray",
  "Memorial Collection",
].forEach((n, i) =>
  add(
    n,
    [95, 165, 195, 275, 510][i],
    "s" + i,
    [8 + i * 4, 6 + i * 2, 0, 5, 5 + i],
    [4],
    n +
      " in soft whites and greens. Includes a handwritten condolence card. Please specify the service time and funeral home at checkout.",
    "Ivory",
  ),
);
["Prom Corsage", "Boutonniere", "Matching Prom Set"].forEach((n, i) =>
  add(
    n,
    [25, 15, 38][i],
    "s" + (i + 5),
    [i === 1 ? 1 : i === 0 ? 2 : 3, 0, 0, 0, 1],
    [3],
    n + " with petite roses, greenery and a ribbon in your school colors.",
  ),
);
add(
  "Blush Bud Vase",
  32,
  "p7",
  [3],
  [5, 7, 10, 13],
  "A few soft pink blooms in a petite glass vase.",
);
[
  "Blush Gift Box",
  "Prayer Plant",
  "Dried Posy",
  "Botanical Card",
  "Celebration Balloons",
  "Printed Satin Ribbon",
].forEach((n, i) =>
  add(
    n,
    [12, 32, 36, 5, 15, 7][i],
    "g" + i,
    [],
    [],
    [
      "A round keepsake box lined with ivory tissue.",
      "A leafy indoor plant in a clay pot.",
      "Dried meadow grasses in kraft paper.",
      "We’ll handwrite your message.",
      "Three balloons in soft pink and gold.",
      "Use the message field to tell us what to print.",
    ][i],
  ),
);
add(
  "Garden in a Box",
  95,
  "g6",
  [10, 0, 0, 6, 4],
  [0, 1, 6, 10, 14],
  "A blush hat box filled with garden roses, daisies and leafy greens.",
);
add(
  "A Single Rose",
  12,
  "g7",
  [1],
  [1, 5, 15],
  "One red rose wrapped in kraft paper.",
  "Red",
);
add(
  "Peony Cloud",
  90,
  "g8",
  [0, 0, 9],
  [0, 5, 6, 14],
  "A generous armful of peonies in a glass vase.",
);
export const extrasIds = [10, 11, 12, 13, 23, 26, 27, 28];
// The original catalog photos show the first shade in the seed catalog.
// A shop may enable or reorder colors without changing those photos.
const originalShades = initial.flowers.map((f) => f.colors[0]);
export function stemImage(k, color = originalShades[k]) {
  if (color !== originalShades[k])
    return `/images/stems/${k}-${color.toLowerCase()}.webp`;
  const file =
    k >= 7 ? "stem" + k : k === 6 ? "gypsophila" : k === 5 ? "sun" : "f" + k;
  return `/images/${file}.webp`;
}
export const money = (n) =>
  "$" + Number(n).toFixed(Number.isInteger(n) ? 0 : 2);
export const emptyDesign = () => ({
  stems: [],
  style: styles[0],
  wrap: "Bare",
  ribbon: "None",
  color: "Blush",
  text: "",
  message: "",
  extras: [],
  budget: 0,
  occasion: "Just Because",
  tones: [],
});
export const today = () => {
  let d = new Date();
  return new Date(+d - d.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
};
export const counts = (p, size) =>
  p.recipe.map((n) => Math.ceil(n * [1, 1.4, 1.8][size]));
export const available = (c, p, size = 0) =>
  p.enabled &&
  p.stock > 0 &&
  counts(p, size).every((n, i) => n <= c.flowers[i].stock);
export function price(c, l) {
  const d = l.design;
  const base = d
    ? d.stems.reduce((sum, s) => sum + c.flowers[s.kind].price, 0) +
      c.wrap[d.wrap] +
      c.ribbon[d.ribbon] +
      c.fee
    : Math.round(c.products[l.id].price * [1, 1.4, 1.8][l.size] * 100) / 100;
  return (
    Math.round(
      (base + (d || l).extras.reduce((n, i) => n + c.products[i].price, 0)) *
        100,
    ) / 100
  );
}
export const title = (c, l) =>
  l.design ? "Custom bouquet" : c.products[l.id].name;
export function recipe(c, id, size) {
  const p = c.products[id];
  const style =
    id === 29
      ? "Flower Box"
      : [5, 22, 31].includes(id)
        ? "Vase Arrangement"
        : styles[0];
  return {
    ...emptyDesign(),
    style,
    stems: counts(p, size).flatMap((n, kind) =>
      Array.from({ length: n }, (_, i) => ({
        kind,
        uid: kind * 100 + i,
        color:
          id === 8 && kind === 3 && c.flowers[kind].colors.includes("Ivory")
            ? "Ivory"
            : c.flowers[kind].colors.includes(p.tone)
              ? p.tone
              : c.flowers[kind].colors[0],
      })),
    ),
  };
}
