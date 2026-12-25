import { test, expect } from "@playwright/test";
import type { Page } from "@playwright/test";

/** D200 — what jsdom cannot show of rows that open, sorting and a caption that
 * stays: geometry, focus and the page's length. */

const open = (page: Page, id: string, theme = "light") =>
  page.goto(`/iframe.html?id=data-table-rows--${id}&globals=theme:${theme}`, { waitUntil: "networkidle" });
const row = (page: Page, name: string) => page.getByRole("button", { name: `Details of row ${name}` });

/** The left edge and the width of every column of the header. */
const columns = (page: Page) =>
  page.locator("#storybook-root thead tr").first().evaluate((tr) => [...tr.children].map((c) => {
    const r = c.getBoundingClientRect();
    return [r.left, r.width];
  }));

test("a row opens under itself, its columns hold still, and the button keeps focus @interaction", async ({ page }) => {
  await open(page, "open-rows");
  await row(page, "T-1041").click();
  await row(page, "T-1044").click();
  const before = await columns(page);
  await row(page, "T-1043").focus();
  await page.keyboard.press("Enter");
  await expect(page.getByText("Ana Ruiz")).toBeVisible();
  await expect(row(page, "T-1043")).toBeFocused();
  expect(await columns(page)).toEqual(before);
  const m = await page.evaluate(() => {
    const own = document.querySelector('tr[data-row-id="T-1043"]')!;
    const detail = own.nextElementSibling!;
    const text = document.createRange();
    text.selectNodeContents(own.querySelector("th")!);
    return {
      touches: detail.getBoundingClientRect().top - own.getBoundingClientRect().bottom,
      width: detail.firstElementChild!.getBoundingClientRect().width - own.getBoundingClientRect().width,
      start: detail.querySelector("td > div")!.getBoundingClientRect().left - text.getBoundingClientRect().left,
      line: getComputedStyle(own.children[1]).borderBottomColor,
    };
  });
  expect(m.touches).toBe(0);
  // WebKit rounds a width to a 64th of a pixel.
  expect(m.width).toBeCloseTo(0, 1);
  expect(Math.abs(m.start)).toBeLessThan(1);
  expect(m.line).toBe("rgba(0, 0, 0, 0)");
});

test("the detail starts at the first column's text after a checkbox column too @interaction", async ({ page }) => {
  for (const [id, name] of [["open-and-selected", "T-1043"], ["open-size-24", "T-1041"]] as const) {
    await open(page, id);
    const off = await page.evaluate((name) => {
      const own = document.querySelector(`tr[data-row-id="${name}"]`)!;
      const text = document.createRange();
      text.selectNodeContents(own.querySelector("th")!);
      return own.nextElementSibling!.querySelector("td > div")!.getBoundingClientRect().left - text.getBoundingClientRect().left;
    }, name);
    expect(Math.abs(off), id).toBeLessThan(1);
  }
});

test("a 24 row stays 24px, with a 24px target @interaction", async ({ page }) => {
  await open(page, "open-size-24");
  const m = await page.evaluate(() => ({
    rows: [...document.querySelectorAll("#storybook-root thead tr, tr[data-row-id]")].map((r) => r.getBoundingClientRect().height),
    targets: [...document.querySelectorAll("#storybook-root button[aria-expanded]")].map((b) => {
      const r = b.getBoundingClientRect();
      return [r.width, r.height];
    }),
  }));
  for (const h of m.rows) expect(h).toBe(24);
  expect(m.targets.length).toBe(4);
  for (const t of m.targets) expect(t).toEqual([24, 24]);
});

test("one press opens every row and the next closes them @interaction", async ({ page }) => {
  await open(page, "open-rows");
  const all = page.getByRole("button", { name: "Details of every row" });
  await all.click();
  await expect(page.locator("[data-psi-table-detail]")).toHaveCount(3);
  await expect(all).toHaveAttribute("aria-expanded", "true");
  await all.click();
  await expect(page.locator("[data-psi-table-detail]")).toHaveCount(0);
});

test("an app can keep one row open at a time @interaction", async ({ page }) => {
  await open(page, "one-open");
  await row(page, "T-1041").click();
  await row(page, "T-1044").click();
  await expect(page.locator("[data-psi-table-detail]")).toHaveCount(1);
  await expect(page.getByText("Wei Lin")).toBeVisible();
});

test("while the table scrolls sideways its caption and an open detail stay in view, the detail as wide as the view @interaction", async ({ page }) => {
  await open(page, "wide-open");
  const measure = () => page.evaluate(() => {
    const c = document.querySelector<HTMLElement>("#storybook-root [role=region]")!;
    const view = c.getBoundingClientRect();
    const detail = c.querySelector("[data-psi-table-detail] > td > div")!.getBoundingClientRect();
    const inner = c.querySelector<HTMLElement>("[data-psi-table-detail] [role=region]")!;
    return {
      scrolled: c.scrollLeft,
      caption: c.querySelector("caption > div")!.getBoundingClientRect().left - view.left,
      detail: [detail.left - view.left, view.right - detail.right],
      innerScrolls: inner.scrollWidth > inner.clientWidth,
    };
  });
  const at = await measure();
  expect(at.scrolled).toBe(200);
  expect(at.innerScrolls).toBe(true);
  expect(at.detail[0]).toBeGreaterThan(0);
  expect(at.detail[1]).toBeGreaterThan(0);
  for (const left of [0, 9999]) {
    await page.locator("#storybook-root [role=region]").first().evaluate((c, left) => { c.scrollLeft = left; }, left);
    const m = await measure();
    expect(m.caption).toBe(at.caption);
    // The last scroll position is a fraction of a pixel.
    m.detail.forEach((d, i) => expect(Math.abs(d - at.detail[i])).toBeLessThan(0.5));
  }
});

test("a table in a cell keeps its own rows and header @interaction", async ({ page }) => {
  await open(page, "in-a-cell");
  const m = await page.evaluate(() => {
    const inner = document.querySelector("#storybook-root table table")!;
    const cell = inner.querySelector("tbody th")!;
    return {
      rows: [...inner.querySelectorAll("tr")].map((r) => r.getBoundingClientRect().height),
      head: getComputedStyle(inner.querySelector("thead")!).position,
      align: getComputedStyle(cell).textAlign,
      font: getComputedStyle(cell).fontSize,
      outer: getComputedStyle(document.querySelector("#storybook-root thead")!).position,
    };
  });
  // The last row has no line of its own; its height is the row's all the same.
  for (const h of m.rows) expect(h).toBe(24);
  expect(m).toMatchObject({ head: "static", align: "start", font: "12px", outer: "sticky" });
});

test("several columns: a press changes its own, a new one goes last, and no label moves @interaction", async ({ page }) => {
  await open(page, "several-sorts");
  const first = () => page.locator("tbody th").allTextContents();
  const header = (name: string) => page.getByRole("columnheader", { name });
  expect(await first()).toEqual(["T-1042", "T-1044", "T-1043", "T-1041"]);
  const before = await columns(page);
  await page.getByRole("button", { name: "Desk" }).click();
  expect(await first()).toEqual(["T-1043", "T-1041", "T-1044", "T-1042"]);
  await page.getByRole("button", { name: "Trade" }).click();
  await expect(page.getByRole("button", { name: "Trade" })).toHaveAccessibleDescription("Sorted 3 of 3, ascending");
  await expect(header("Desk")).toHaveAttribute("aria-sort", "descending");
  expect(await header("Trade").getAttribute("aria-sort")).toBeNull();
  for (const name of ["Desk", "Amount", "Trade", "Trade"]) await page.getByRole("button", { name }).click();
  for (const name of ["Desk", "Trade"]) await expect(header(name)).toHaveAttribute("aria-sort", "none");
  // Half a pixel: the room kept for a number (1ch) and the number itself round
  // apart by 1/64px in some fonts. A label that moves, moves by a digit.
  const after = (await columns(page)).flat();
  expect(after).toHaveLength(before.flat().length);
  before.flat().forEach((at, i) => expect(Math.abs(after[i] - at)).toBeLessThan(0.5));
});

test("one way: the press asks for its own direction only; with a way back the third press clears @interaction", async ({ page }) => {
  await open(page, "one-way-sorts");
  const amount = page.getByRole("columnheader", { name: "Amount" });
  await expect(amount.locator("[data-mark]")).toHaveAttribute("data-mark", "only-desc");
  await amount.getByRole("button").click();
  await expect(amount).toHaveAttribute("aria-sort", "descending");
  await amount.getByRole("button").click({ force: true });
  await expect(amount).toHaveAttribute("aria-sort", "descending");
  await expect(amount.getByRole("button")).toBeFocused();

  await open(page, "back-to-unsorted");
  const trade = page.getByRole("columnheader", { name: "Trade" });
  await trade.getByRole("button").click();
  await expect(trade).toHaveAttribute("aria-sort", "descending");
  await trade.getByRole("button").click();
  await expect(trade).toHaveAttribute("aria-sort", "none");
});

test("hidden inputs and hidden text in a scrolled table do not make the page longer @interaction", async ({ page }) => {
  await page.goto("/iframe.html?id=data-table--two-row-header&globals=theme:light", { waitUntil: "networkidle" });
  const spare = () => page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
  expect(await spare()).toBe(0);
  await page.goto("/iframe.html?id=data-table--in-container&globals=theme:light", { waitUntil: "networkidle" });
  await page.evaluate(() =>
    document.querySelectorAll("#storybook-root tbody td:first-child").forEach((td) => td.insertAdjacentHTML("beforeend", '<span class="psi-sr-only">hidden</span>')));
  expect(await spare()).toBe(0);
});

for (const theme of ["light", "dark", "acme", "ember"]) {
  test(`${theme}: a subtle accent button is readable on a selected row, and so is the open button @interaction`, async ({ page }) => {
    const ratios = () => page.evaluate(() => {
      const ctx = Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d", { willReadFrequently: true })!;
      const paint = (layers: string[]) => {
        ctx.clearRect(0, 0, 1, 1);
        for (const l of layers) { ctx.fillStyle = l; ctx.fillRect(0, 0, 1, 1); }
        return [...ctx.getImageData(0, 0, 1, 1).data].slice(0, 3);
      };
      const lum = (px: number[]) => {
        const [r, g, b] = px.map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
      };
      return [...document.querySelectorAll<HTMLElement>("#storybook-root tbody button")].map((b) => {
        const table = getComputedStyle(b.closest("table")!).backgroundColor;
        const under = [table, getComputedStyle(b.closest("td, th")!).backgroundColor, getComputedStyle(b).backgroundColor];
        const [x, y] = [lum(paint([...under, getComputedStyle(b).color])), lum(paint(under))];
        return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
      });
    });
    await open(page, "button-in-row", theme);
    for (const r of await ratios()) expect(r).toBeGreaterThanOrEqual(4.5);
    await open(page, "open-and-selected", theme);
    for (const r of await ratios()) expect(r).toBeGreaterThanOrEqual(3);
  });
}
