import { test, expect } from "@playwright/test";
import type { Page } from "@playwright/test";

/** D193 — Grid: equal columns that wrap, measured, because a class on an
 * element does not show how wide it is. */

const open = async (page: Page, id: string, width = 1000) => {
  await page.setViewportSize({ width, height: 900 });
  await page.goto(`/iframe.html?id=${id}&globals=theme:light`, { waitUntil: "networkidle" });
};

const items = (page: Page, nth = 0) =>
  page.locator("[data-psi-grid]").nth(nth).evaluate((grid) => {
    const g = grid.getBoundingClientRect();
    return {
      width: g.width,
      overflows: grid.scrollWidth > grid.clientWidth,
      items: [...grid.children].map((el) => {
        const r = el.getBoundingClientRect();
        return { x: Math.round(r.x), top: Math.round(r.y), width: Math.round(r.width * 10) / 10, height: Math.round(r.height), end: r.right - g.right };
      }),
    };
  });

const columns = (grid: { items: { x: number }[] }) => new Set(grid.items.map((i) => i.x)).size;

test("as many equal columns as fit, and one height to a row @interaction", async ({ page }) => {
  for (const [width, count] of [[1000, 3], [700, 2], [360, 1]] as const) {
    await open(page, "components-grid--cards", width);
    const grid = await items(page);
    expect(columns(grid), `at ${width}`).toBe(count);
    expect(grid.overflows).toBe(false);
    const widths = grid.items.map((i) => i.width);
    expect(Math.max(...widths) - Math.min(...widths)).toBeLessThan(0.2);
    expect(Math.min(...widths)).toBeGreaterThanOrEqual(240);
    for (const row of new Set(grid.items.map((i) => i.top)))
      expect(new Set(grid.items.filter((i) => i.top === row).map((i) => i.height)).size).toBe(1);
  }
});

test("in a box narrower than one column there is one, and nothing sticks out @interaction", async ({ page }) => {
  await open(page, "components-grid--narrow");
  const grid = await items(page);
  expect(grid.width).toBe(200);
  expect(columns(grid)).toBe(1);
  expect(grid.items.map((i) => i.width)).toEqual([200, 200]);
});

test("in a parent that fits its content the columns keep their width @interaction", async ({ page }) => {
  await open(page, "components-grid--cards");
  for (const css of ["display: flex; flex-direction: column; align-items: flex-start", "display: flex", "display: grid; justify-items: start"]) {
    await page.locator("[data-psi-grid]").evaluate((g, css) => { g.parentElement!.style.cssText = css; }, css);
    const grid = await items(page);
    expect(columns(grid), css).toBe(3);
    expect(Math.min(...grid.items.map((i) => i.width)), css).toBeGreaterThanOrEqual(240);
  }
});

test("a long word breaks inside its column @interaction", async ({ page }) => {
  await open(page, "components-grid--cards", 700);
  await page.locator("[data-psi-grid] h3").first().evaluate((h) => (h.textContent = "Rindfleischetikettierungsüberwachungsaufgabenübertragungsgesetz"));
  const grid = await items(page);
  expect(columns(grid)).toBe(2);
  expect(Math.abs(grid.items[0].width - grid.items[1].width)).toBeLessThan(0.2);
  expect(await page.locator("[data-psi-grid] h3").first().evaluate((h) => h.scrollWidth - h.clientWidth)).toBe(0);
});

test("two items leave the end of the row empty, and share it with stretch @interaction", async ({ page }) => {
  await open(page, "components-grid--stretch");
  const plain = await items(page, 0);
  const stretched = await items(page, 1);
  expect(plain.items[1].end).toBeLessThan(-240);
  expect(Math.abs(stretched.items[1].end)).toBeLessThan(1);
  expect(stretched.items[0].width).toBeGreaterThan(plain.items[0].width);
});

test("in a list each card and panel is as tall as its row @interaction", async ({ page }) => {
  await open(page, "components-grid--list");
  await expect(page.getByRole("list", { name: "Steps of the journey" })).toBeVisible();
  await expect(page.getByRole("listitem")).toHaveCount(4);
  const gaps = await page.getByRole("listitem").evaluateAll((all) =>
    all.map((li) => Math.abs(li.getBoundingClientRect().height - li.firstElementChild!.getBoundingClientRect().height)),
  );
  expect(Math.max(...gaps)).toBeLessThan(0.5);
});

test("the summary tiles share a width and a height, and a figure of any length @interaction", async ({ page }) => {
  await open(page, "patterns-presets--summary-tiles");
  await page.locator("[data-psi-grid] .psi-tabular").first().evaluate((p) => (p.textContent = "€1,204,318.00"));
  const grid = await items(page);
  expect(grid.items).toHaveLength(4);
  expect(columns(grid)).toBe(4);
  expect(new Set(grid.items.map((i) => i.height)).size).toBe(1);
  expect(Math.abs(grid.items[0].width - grid.items[3].width)).toBeLessThan(0.2);
});

test("a row wraps, centred on each line, with one gap both ways @interaction", async ({ page }) => {
  await open(page, "components-stack--row");
  const boxes = await page.getByRole("button", { name: "Edit" }).evaluate((b) =>
    [...b.parentElement!.children].map((c) => {
      const r = c.getBoundingClientRect();
      return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, middle: (r.top + r.bottom) / 2 };
    }),
  );
  const first = boxes.filter((b) => b.top < boxes[2].bottom);
  const rest = boxes.filter((b) => b.top >= boxes[2].bottom);
  expect(first).toHaveLength(3);
  expect(rest.length).toBeGreaterThan(0);
  expect(boxes[1].left - boxes[0].right).toBeCloseTo(8, 0);
  expect(boxes[2].left - boxes[1].right).toBeCloseTo(8, 0);
  for (const b of first) expect(Math.abs(b.middle - first[0].middle)).toBeLessThan(0.6);
  expect(rest[0].left).toBeCloseTo(boxes[0].left, 0);
  expect(rest[0].top - boxes[2].bottom).toBeCloseTo(8, 0);
});
