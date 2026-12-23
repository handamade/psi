import { test, expect, type Page } from "@playwright/test";

/** D157 — Psi at a 2px border. A theme may set --psi-border-width, so every
 * line and every calc() that allows for one has to follow. */

async function open(page: Page, id: string) {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(`/iframe.html?id=${id}&globals=theme:light`, { waitUntil: "networkidle" });
}

const widen = (page: Page) =>
  page.evaluate(() => document.documentElement.style.setProperty("--psi-border-width", "2px"));

/** Heights and line widths of every match, in order. The line is the
 * block-start border, or, where there is none, an inset ring's spread: D174's
 * 24 SegmentedControl draws its outline as a ring. */
const boxes = (page: Page, selector: string) =>
  page.locator(selector).evaluateAll((els) =>
    els.map((el) => {
      const cs = getComputedStyle(el);
      const ring = /(\S+px) inset/.exec(cs.boxShadow)?.[1] ?? "0px";
      return {
        height: el.getBoundingClientRect().height,
        border: cs.borderTopWidth !== "0px" ? cs.borderTopWidth : ring,
      };
    }),
  );

const root = "#storybook-root";
for (const [name, id, selector] of [
  ["Input", "components-input--all-sizes", `${root} input`],
  ["Select", "components-select--all-sizes", `${root} select`],
  ["Combobox", "components-combobox--sizes", `${root} [data-psi-combobox]`],
  ["Combobox, multiple", "components-combobox--multiple", `${root} [data-psi-combobox]`],
  ["Button outline", "components-button--outline", `${root} button`],
  ["SegmentedControl", "components-segmentedcontrol--sizes", `${root} [role=radiogroup]`],
  [".psi-control", "components-field--file-input", `${root} .psi-control`],
] as const) {
  test(`${name} draws a 2px line and keeps its height @interaction`, async ({ page }) => {
    await open(page, id);
    const before = await boxes(page, selector);
    expect(before.length).toBeGreaterThan(0);
    expect(new Set(before.map((b) => b.border))).toEqual(new Set(["1px"]));
    await widen(page);
    expect(await boxes(page, selector)).toEqual(before.map((b) => ({ ...b, border: "2px" })));
  });
}

test("Card draws a 2px line @interaction", async ({ page }) => {
  await open(page, "components-card--stacked");
  await widen(page);
  const lines = await boxes(page, `${root} [class*=card]`);
  expect(lines.some((l) => l.border === "2px")).toBe(true);
  expect(lines.some((l) => l.border === "1px")).toBe(false);
});

test("NavBar's line follows the shared width, at the root it is declared on @interaction", async ({ page }) => {
  await open(page, "components-navbar--default");
  await widen(page);
  const bar = page.locator(`${root} header`).first();
  expect(await bar.evaluate((el) => getComputedStyle(el).borderBottomWidth)).toBe("2px");
});

test("the selected tab's bar starts on the outer edge of the list's rule @interaction", async ({ page }) => {
  for (const [id, edge, offset] of [
    // The rule is an inset shadow over this much padding (D182).
    ["components-tabs--horizontal", "paddingBottom", "bottom"],
    ["components-tabs--vertical", "borderLeftWidth", "left"],
  ] as const) {
    await open(page, id);
    await widen(page);
    const list = page.locator("[role=tablist]").first();
    expect(await list.evaluate((el, p) => getComputedStyle(el)[p], edge)).toBe("2px");
    const tab = page.locator("[role=tab][aria-selected=true]").first();
    expect(await tab.evaluate((el, p) => getComputedStyle(el, "::after")[p], offset)).toBe("-2px");
  }
});

test("Table's corner cells take the radius less the 2px line @interaction", async ({ page }) => {
  await open(page, "data-table--size-40");
  const read = () =>
    page.locator(`${root} table`).first().evaluate((table) => ({
      table: Number.parseFloat(getComputedStyle(table).borderTopLeftRadius),
      cell: Number.parseFloat(getComputedStyle(table.querySelector("th")!).borderTopLeftRadius),
    }));
  const before = await read();
  expect(before.table - before.cell).toBe(1);
  await widen(page);
  const after = await read();
  expect(after.table - after.cell).toBe(2);
});

test("an open Menu and an open Combobox list draw a 2px line and allow for it @interaction", async ({ page }) => {
  for (const [id, popup, chrome] of [
    ["components-menu--long-menu", "[role=menu]", "--_psi-menu-chrome"],
    ["components-combobox--default", "[data-psi-combobox-popup]", "--_psi-combobox-chrome"],
  ] as const) {
    await open(page, id);
    await widen(page);
    if (id.includes("combobox")) await page.locator(`${root} input[role=combobox]`).first().press("ArrowDown");
    const el = page.locator(popup).first();
    await expect(el).toBeVisible();
    expect(await el.evaluate((node) => getComputedStyle(node).borderTopWidth)).toBe("2px");
    // Two margins and two paddings of 4px, and two borders.
    const room = await el.evaluate((node, name) => {
      const probe = document.createElement("i");
      probe.style.cssText = `position:absolute;display:block;width:var(${name})`;
      node.append(probe);
      const width = probe.getBoundingClientRect().width;
      probe.remove();
      return width;
    }, chrome);
    expect(room).toBe(20);
  }
});
