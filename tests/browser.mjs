import { chromium } from "playwright";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { initial, occasions } from "../src/catalog.mjs";
const port = 5284;
const server = spawn(process.execPath, ["server.mjs", "--production"], {
  env: {
    ...process.env,
    PORT: String(port),
    DB_PATH: ":memory:",
    ADMIN_KEY: "localtest",
    STRIPE_SECRET_KEY: "",
  },
});
server.stderr.pipe(process.stderr);
await once(server.stdout, "data");
const url = "http://127.0.0.1:" + port + "/";
const benchmark = process.argv.includes("--fps");

async function measureScrolling(page) {
  const chrome = await page.context().newCDPSession(page);
  const results = [];
  for (const route of ["home", "shop"]) {
    await page.goto(url + "#" + route);
    await page.locator(route === "home" ? ".hero" : ".catalogFilters").waitFor();
    await page.mouse.move(720, 450);
    const distance = await page.evaluate(async () => {
      await document.fonts.ready;
      const times = [];
      let last = scrollY, frame;
      function sample(now) {
        // Only count frames in which the document actually advanced.
        if (scrollY !== last) times.push(now);
        last = scrollY;
        frame = requestAnimationFrame(sample);
      }
      frame = requestAnimationFrame(sample);
      window.stopSampling = () => {
        cancelAnimationFrame(frame);
        return { times, end: scrollY };
      };
      return document.documentElement.scrollHeight - innerHeight;
    });
    assert(distance > 0, `${route} has no scrollable content`);
    // Let Chrome generate continuous input independently of the page's JS.
    await chrome.send("Input.synthesizeScrollGesture", {
      x: 720,
      y: 450,
      yDistance: -distance,
      speed: 1200,
      gestureSourceType: "mouse",
      preventFling: true,
    });
    const { times, end } = await page.evaluate(async () => {
      await new Promise(requestAnimationFrame);
      return window.stopSampling();
    });
    assert(end >= distance * 0.95, `${route} did not scroll to the bottom`);
    assert(times.length > 1, `${route} did not produce scroll frames`);
    const gaps = times.slice(1).map((t, i) => t - times[i]).sort((a, b) => a - b);
    results.push({
      route,
      fps: (gaps.length * 1000) / (times.at(-1) - times[0]),
      p95Ms: gaps[Math.ceil(gaps.length * 0.95) - 1],
      longestGapMs: gaps.at(-1),
    });
  }
  console.table(results);
  for (const { route, fps, p95Ms } of results)
    assert(fps >= 57 && p95Ms <= 20, `${route} missed the scroll frame budget`);
}

async function run(width, lite) {
  const browser = await chromium.launch({
    channel: "chrome",
    headless: !benchmark,
    args: benchmark ? [] : lite ? ["--disable-webgl"] : ["--enable-unsafe-swiftshader"],
  });
  const page = await browser.newPage({
    viewport: { width, height: width === 390 ? 844 : 900 },
    deviceScaleFactor: benchmark ? 2 : 1,
    reducedMotion: "no-preference",
  });
  const errors = [];
  page.setDefaultTimeout(5500);
  page.on("pageerror", (err) => {
    console.error(err);
    errors.push(err);
  });
  const button = (name) => page.getByRole("button", { name, exact: true });
  const label = (name) => page.getByLabel(name, { exact: true });
  const click = async (name) => button(name).first().click();
  const snap = async (name) => {
    if (process.env.SHOTS)
      await page.screenshot({ path: "/tmp/" + name + width + ".jpg" });
  };
  const wait = (ms) => page.waitForTimeout(ms);
  try {
    if (benchmark) {
      await measureScrolling(page);
      assert.equal(errors.length, 0);
      return;
    }
    await page.goto(url);
    await wait(800);
    await snap("home");
    assert.equal(await page.title(), "Stem Galley | Stem Gallery");
    assert.equal(await page.locator("header .logo").textContent(), "Stem Gallery");
    const fitsWindow = async () =>
      assert(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      );
    await fitsWindow();
    await page
      .getByRole("heading", { name: "Stem Galley", exact: true })
      .waitFor();
    await click("Next slide");
    const featuredLink = () => page.locator(".shopPhoto").getAttribute("href");
    assert.equal(await featuredLink(), "#product/2");
    await click("Previous slide");
    assert.equal(await featuredLink(), "#product/0");
    await click("Occasions");
    await page.getByRole("link", { name: "All occasions" }).waitFor();
    await page.keyboard.press("Escape");
    await page.locator('header nav a[href="#shop"]').click();
    const tabs = page.getByRole("group", { name: "Shop by occasion" });
    const flowers = initial.products.filter((p) => p.enabled && p.recipe.length);
    const checkFlowers = async (occasion) => {
      const index = occasions.indexOf(occasion);
      await tabs.locator('[aria-current="page"]').filter({ hasText: occasion }).waitFor();
      assert.deepEqual(
        await page.locator(".products article h3").allTextContents(),
        flowers
          .filter((p) => index < 0 || p.tags.includes(index))
          .map((p) => p.name),
      );
    };
    await checkFlowers("All Flowers");
    await fitsWindow();
    await tabs.getByText("Birthday").click();
    await checkFlowers("Birthday");
    await click("More occasions");
    await fitsWindow();
    await tabs.getByText("Anniversary").click();
    await checkFlowers("Anniversary");
    await tabs.getByText("All Flowers").click();
    await checkFlowers("All Flowers");
    await page.locator("header .logo").click();
    await page.locator(".actions a").last().click();
    await page.locator(".stage canvas").waitFor();
    await wait(1800);
    await snap("start");
    assert.equal(await page.locator(".botanicalSignature").textContent(), "Stem Gallery");
    await fitsWindow();
    assert.equal(await page.locator(".summary").count(), 1);
    const currentStep = () =>
      page.locator(".designSteps [aria-current=step]").textContent();
    assert.match(await currentStep(), /Arrange/);
    await click("How it works");
    await page.getByRole("heading", { name: "How it works" }).waitFor();
    await click("Back to my bouquet");
    await click("Zoom in");
    await click("Reset view");
    const wrapStep = "Continue to wrapping";
    const total = () => page.locator(".pay strong").textContent();
    const chosen = async (name) =>
      assert.equal(await button(name).getAttribute("aria-pressed"), "true");
    assert.equal(await total(), "$12");
    assert.equal(await page.locator(".pay span").innerText(), "3 stems");
    assert.equal(await page.locator(".materialChoices").count(), 0);
    const roseCount = label("Rose count");
    assert.equal(await roseCount.innerText(), "3");
    const rosePhoto = button("Add Rose").locator("img");
    const photoURL = () =>
      rosePhoto.evaluate(async (img) => {
        await img.decode();
        return img.currentSrc;
      });
    const blush = await photoURL();
    await click("Red Rose");
    await chosen("Red Rose");
    assert.notEqual(await photoURL(), blush);
    assert.equal(await rosePhoto.getAttribute("alt"), "Red Rose");
    assert.equal(await roseCount.innerText(), "3");
    assert.equal(await total(), "$12");
    await click("Add one Rose");
    assert.equal(await roseCount.innerText(), "4");
    await page.keyboard.press("ControlOrMeta+z");
    assert.equal(await roseCount.innerText(), "3");
    await page.keyboard.press("ControlOrMeta+Shift+z");
    assert.equal(await roseCount.innerText(), "4");
    assert.match(
      await page.locator(".totals .stemline .meta").textContent(),
      /Red/,
    );
    await click("Undo");
    await click("Blush Rose");
    assert.equal(await photoURL(), blush);
    await click("Remove one Rose");
    assert.equal(await roseCount.innerText(), "2");
    assert.equal(await total(), "$8");
    await click("Undo");
    assert.equal(await roseCount.innerText(), "3");
    assert(await button("Remove one Tulip").isDisabled());
    await click("Add one Tulip");
    assert.equal(await label("Tulip count").innerText(), "1");
    assert.equal(await total(), "$15");
    await click("Remove one Tulip");
    assert.equal(await label("Tulip count").innerText(), "0");
    assert(await button("Remove one Tulip").isDisabled());
    assert.equal(await total(), "$12");
    await click("Clear bouquet");
    assert(await button(wrapStep).isDisabled());
    await click("Undo");
    await click(wrapStep);
    assert.match(await currentStep(), /Wrap/);
    await chosen("Bare");
    await chosen("None");
    await click("Preview bouquet");
    assert.match(await currentStep(), /Preview/);
    assert.equal(await total(), "$12");
    await click("Edit design");
    await click("Back to flowers");
    if (!lite) {
      await wait(1100);
      const bounds = await page.locator("canvas").boundingBox();
      const centerX = bounds.x + bounds.width * 0.61,
        centerY = bounds.y + bounds.height * 0.37;
      await page.mouse.click(centerX, centerY);
      await page.locator(".selected").waitFor();
      assert.equal(
        await page.locator(".selected span").innerText(),
        "Blush Rose",
      );
      await click("Replace");
      await click("Add Sunflower");
      assert.equal(await total(), "$12.50");
      await click("Undo");
      await wait(1100);
      await page.mouse.move(centerX, centerY);
      await page.mouse.down();
      await page.mouse.move(centerX + 48, centerY + 40, { steps: 6 });
      await page.mouse.up();
      assert(await button("Undo").isEnabled());
      await click("Undo");
      await button("Add Rose").dragTo(page.locator("canvas"));
      await click("Undo");
    }
    await click("Add Rose");
    await click("Add Peony");
    assert.equal(await total(), "$24");
    await click("Remove Rose");
    await click("Undo");
    await click("Redo");
    assert.equal(await total(), "$20");
    await page.locator("canvas").scrollIntoViewIfNeeded();
    const stage = await page.locator("canvas").boundingBox();
    const x = stage.x + stage.width * 0.25,
      y = stage.y + stage.height * 0.55;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 160, y + 8, { steps: 12 });
    await page.mouse.up();
    await click("Reset view");
    await page.locator(".styleMenu select").selectOption("Garden Style");
    await click(wrapStep);
    assert.equal(await page.locator(".styleMenu").count(), 0);
    await click("Layered +$7");
    await click("Silk +$5");
    assert.equal(await total(), "$32");
    await click("Ivory +$4");
    await click("Satin +$2");
    assert.equal(await total(), "$26");
    await wait(1100);
    await snap("wrap");
    await click("Back to flowers");
    assert.equal(await page.locator(".materialChoices").count(), 0);
    assert.equal(await total(), "$26");
    await click("Budget");
    await page.locator("input[type=number]").fill("50");
    await click("Red");
    await click("Ivory");
    await click("Design for $50");
    assert(Number((await total()).slice(1)) <= 50);
    await click(wrapStep);
    await chosen("Ivory +$4");
    await chosen("Satin +$2");
    await click("Preview bouquet");
    await wait(1800);
    await snap("preview");
    await click("Detail");
    await wait(1000);
    const download = page.waitForEvent("download");
    await click("Download preview");
    const photo = await download;
    assert.equal(await photo.failure(), null);
    assert.equal(photo.suggestedFilename(), "Stem-Gallery.jpg");
    if (process.env.SHOTS) await photo.saveAs("/tmp/detail" + width + ".jpg");
    await click("Top");
    await click("Side");
    await click("Full");
    await click("Save design");
    await click("Add to Bag");
    await page.locator('dialog a[href="#checkout"]').click();
    await label("Full name").fill("Sample Buyer");
    await label("Email").fill("buyer@example.test");
    await label("Phone").fill("0000000");
    await label("Pickup date").fill("2030-04-01");
    await click("Place demo order");
    await page.getByText("Order confirmed").waitFor();
    await wait(300);
    await snap("confirmed");
    await page.goto(url + "#admin");
    await label("Staff key").fill("localtest");
    await click("Open dashboard");
    await page
      .locator("summary")
      .filter({ hasText: "Sample Buyer" })
      .first()
      .click();
    const views = page.locator("details[open] .ticket img");
    assert.equal(await views.count(), 3);
    const savedViews = await views.evaluateAll(async (images) =>
      Promise.all(
        images.map(async (image) => {
          await image.decode();
          return image.currentSrc;
        }),
      ),
    );
    assert.equal(new Set(savedViews).size, 3);
    await page
      .locator("details[open] .ticket select")
      .selectOption("Arranging");
    await wait(450);
    await page.goto(url + "#shop");
    await page.locator(".catalogFilters").waitFor();
    await label("Budget").selectOption("50");
    assert((await page.locator(".products article").count()) > 0);
    await label("Budget").selectOption("0");
    await page.locator(".products article a").first().click();
    await click("Deluxe");
    await page.getByText("Customize This Bouquet").click();
    await wait(1200);
    await snap("custom");
    await click(wrapStep);
    await chosen("Bare");
    await chosen("None");
    await page.goto(url + "#studio/saved/0");
    await button("Back to flowers").waitFor();
    await chosen("Ivory +$4");
    await chosen("Satin +$2");
    await page.goto(url + "#shop/4");
    await page.locator(".quick").first().click();
    await page.locator('dialog a[href="#checkout"]').click();
    await click("Local delivery");
    for (const [name, value] of Object.entries({
      "Full name": "Example",
      Email: "contact@example.test",
      Phone: "0000",
      Recipient: "Sample",
      "Street address, unit and city": "Test",
      "Postal code": "00000",
      "Delivery date": "2030-01-02",
    }))
      await label(name).fill(value);
    await click("Place demo order");
    await page.getByText("Order confirmed").waitFor();
    assert.equal(errors.length, 0);
    console.log(
      "Passed checkout, studio, budget, florist sheet, catalog and delivery at width",
      width,
    );
  } catch (err) {
    console.error((await page.locator("body").innerText()).slice(-1500));
    await page.screenshot({ path: "/tmp/browser-fail.jpg" });
    throw err;
  } finally {
    await browser.close();
  }
}
try {
  await run(1440, false);
  if (!benchmark) await run(390, true);
} finally {
  server.kill();
}
