import { test, expect, type Page } from "@playwright/test";

/** D160 — an inline DescriptionList shares one term column. */

const story = (id: string) => `/iframe.html?id=components-descriptionlist--${id}&globals=theme:light`;

const lefts = (page: Page, selector: string) =>
  page.locator(selector).evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().left)));

test("every value and every term starts at one edge @interaction", async ({ page }) => {
  await page.goto(story("inline"), { waitUntil: "networkidle" });
  expect(new Set(await lefts(page, "dd")).size).toBe(1);
  expect(new Set(await lefts(page, "dt")).size).toBe(1);
});

test("without the token the list keeps its two columns @interaction", async ({ page }) => {
  await page.goto(story("inline"), { waitUntil: "networkidle" });
  // `initial` is the guaranteed-invalid value, as if an older tokens package never declared it.
  await page.locator("dl").evaluate((el) => el.style.setProperty("--psi-description-list-term-max-width", "initial"));
  const columns = await page.locator("dl").evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(" ").length);
  expect(columns).toBe(2);
  expect(new Set(await lefts(page, "dd")).size).toBe(1);
  const [dt] = await lefts(page, "dt");
  const [dd] = await lefts(page, "dd");
  expect(dd).toBeGreaterThan(dt);
});

test("a long term wraps at half the list and leaves its value room @interaction", async ({ page }) => {
  await page.goto(story("inline-long-term"), { waitUntil: "networkidle" });
  const dl = page.locator("dl");
  const { width, scrollWidth, clientWidth } = await dl.evaluate((el) => ({
    width: el.getBoundingClientRect().width,
    scrollWidth: el.scrollWidth,
    clientWidth: el.clientWidth,
  }));
  expect(width).toBe(240);
  expect(scrollWidth).toBe(clientWidth);
  for (const w of await page.locator("dt").evaluateAll((els) => els.map((el) => el.getBoundingClientRect().width))) {
    expect(w).toBeLessThanOrEqual(120);
  }
  for (const w of await page.locator("dd").evaluateAll((els) => els.map((el) => el.getBoundingClientRect().width))) {
    expect(w).toBeGreaterThanOrEqual(80);
  }
  // A term with no break point wraps inside its column instead of running into its value.
  for (const [scroll, client] of await page.locator("dt").evaluateAll((els) => els.map((el) => [el.scrollWidth, el.clientWidth]))) {
    expect(scroll).toBeLessThanOrEqual(client);
  }
});

test("an item inside a wrapper keeps its own row @interaction", async ({ page }) => {
  await page.goto(story("inline-wrapped"), { waitUntil: "networkidle" });
  const [date, wrapped, amount] = await lefts(page, "dd");
  expect(date).toBe(amount);
  expect(wrapped).not.toBe(date);
  const wrappedTerm = await page.getByTestId("wrapper").locator("dt").evaluate((el) => el.getBoundingClientRect().right);
  expect(wrapped).toBeGreaterThan(wrappedTerm);
  // The wrapper is not an item, so it spans both columns rather than sitting in the term column.
  const listWidth = await page.locator("dl").evaluate((el) => el.getBoundingClientRect().width);
  const wrapperWidth = await page.getByTestId("wrapper").evaluate((el) => el.getBoundingClientRect().width);
  expect(wrapperWidth).toBe(listWidth);
});

test("stacked puts each term above its value @interaction", async ({ page }) => {
  await page.goto(story("stacked"), { waitUntil: "networkidle" });
  const pairs = await page.locator("dl > div").evaluateAll((els) =>
    els.map((el) => [el.querySelector("dt")!.getBoundingClientRect(), el.querySelector("dd")!.getBoundingClientRect()]),
  );
  for (const [dt, dd] of pairs) {
    expect(dd.top).toBeGreaterThanOrEqual(dt.bottom);
    expect(dd.left).toBe(dt.left);
  }
});
