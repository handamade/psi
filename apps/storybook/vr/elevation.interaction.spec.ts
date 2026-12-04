import { test, expect, type Page } from "@playwright/test";

/** D161 — the levels follow one page-wide light. A Menu's shadow is three
 * layers (lit edge, key, ambient); each offset is the light times a length. */

async function open(page: Page) {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/iframe.html?id=components-menu--default&globals=theme:light", { waitUntil: "networkidle" });
}

/** The [x, y] offset of each box-shadow layer, in px. Computed values print
 * the colour first, so the first two lengths of each layer are the offsets. */
const offsets = (page: Page) =>
  page.locator('[role="menu"]').first().evaluate((el) =>
    getComputedStyle(el).boxShadow.split(/,(?![^(]*\))/).map((layer) => {
      const [x, y] = [...layer.matchAll(/(-?\d+(?:\.\d+)?)px/g)].map((m) => Number(m[1]));
      return [x, y];
    }),
  );

test("a Menu's shadow falls down and to the right by default @interaction", async ({ page }) => {
  await open(page);
  expect(await offsets(page)).toEqual([[0.5, 1], [1, 2], [4, 8]]);
});

test("setting the light on :root turns every layer of a Menu's shadow @interaction", async ({ page }) => {
  await open(page);
  await page.evaluate(() => document.documentElement.style.setProperty("--psi-light-x", "-1"));
  const layers = await offsets(page);
  expect(layers).toHaveLength(3);
  for (const [x] of layers) expect(x).toBeLessThan(0);
  expect(layers.map(([x]) => x)).toEqual([-1, -2, -8]);
});

test("the lit edge is an inner shadow @interaction", async ({ page }) => {
  await open(page);
  const shadow = await page.locator('[role="menu"]').first().evaluate((el) => getComputedStyle(el).boxShadow);
  expect(shadow.split(/,(?![^(]*\))/)[0]).toMatch(/inset/);
});
