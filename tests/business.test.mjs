import { test } from "node:test";
import assert from "node:assert/strict";
import { initial, recipe, price, today } from "../src/catalog.mjs";
import { quote, reserve, validateConfig } from "../business.mjs";

const order = () => ({
  details: {
    method: "Pickup",
    date: today(),
    name: "Test",
    phone: "123",
    email: "test@example.test",
  },
  bag: [{ id: 1, size: 0, extras: [], qty: 1 }],
});
test("Shared inventory covers arrangements, custom stems and gifts", () => {
  const c = structuredClone(initial),
    b = order();
  b.bag.push({
    design: {
      ...recipe(c, 1, 0),
      wrap: "Ivory",
      ribbon: "Satin",
      extras: [10],
    },
    images: Array(3).fill("data:image/jpeg;base64,/9j/"),
    qty: 2,
    size: 0,
  });
  const result = quote(c, b);
  assert.equal(result.stock.flowers[0], 36);
  assert.equal(result.stock.products[10], 2);
  assert.equal(result.total, 65 + 2 * (48 + 4 + 2 + 29));
  reserve(c, result.stock);
  assert.equal(c.flowers[0].stock, 144);
  reserve(c, result.stock, 1);
  assert.deepEqual(c, initial);
});
test("Checks combined demand before subtracting stock", () => {
  const c = structuredClone(initial),
    b = order();
  c.flowers[0].stock = 15;
  b.bag.push({ ...b.bag[0] });
  assert.throws(() => quote(c, b), /Rose/);
  assert.equal(c.flowers[0].stock, 15);
});
test("Uses the current catalog and honors only configured codes", () => {
  const c = structuredClone(initial),
    b = order();
  b.bag[0].price = 0;
  c.products[1].price = 70;
  assert.equal(quote(c, b).total, 70);
  b.promo = "bloom";
  assert.throws(() => quote(c, b));
  c.promo = "BLOOM";
  assert.equal(quote(c, b).total, 63);
});
test("Rejects invalid stock, quantity, delivery zone and closed dates", () => {
  const c = structuredClone(initial),
    b = order();
  b.bag[0].qty = -1;
  assert.throws(() => quote(c, b));
  b.bag[0].qty = 1;
  c.products[1].enabled = false;
  assert.throws(() => quote(c, b));
  c.products[1].enabled = true;
  c.zone = "60622,60623";
  Object.assign(b.details, {
    method: "Delivery",
    recipient: "A",
    address: "Sample",
    zip: "60624",
  });
  assert.throws(() => quote(c, b), /postal code/);
  b.details.zip = "60622";
  assert.equal(quote(c, b).total, 74);
  c.closed = today();
  assert.throws(() => quote(c, b), /date/);
});
test("Requires preparation images, valid extras and available colors", () => {
  const c = structuredClone(initial),
    b = order(),
    design = recipe(c, 0, 0);
  b.bag[0].design = design;
  assert.throws(() => quote(c, b), /views/);
  b.bag[0].images = Array(3).fill("data:image/jpeg;base64,/9j/");
  design.extras = [0];
  assert.throws(() => quote(c, b));
  design.extras = [];
  design.stems[0].color = "Blue";
  assert.throws(() => quote(c, b), /color/);
});
test("Checks admin edits", () => {
  const c = structuredClone(initial);
  validateConfig(c, initial);
  c.flowers[0].stock = -1;
  assert.throws(() => validateConfig(c, initial));
});
