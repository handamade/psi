import { test, expect } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";
import { chromiumOnly, NO_FORCED_COLOURS, notIn, TOOL } from "./engines.ts";

/** D222 — what jsdom cannot show of columns that people change: that the others keep
 * their width, that the line stays under the pointer, where a dragged header goes, and
 * what is scrolled for it. */

const open = (page: Page, id: string) =>
  page.goto(`/iframe.html?id=data-table-columns--${id}&globals=theme:light`, { waitUntil: "networkidle" });

const header = (page: Page, name: string) => page.getByRole("columnheader", { name, exact: true });
const handle = (page: Page, name: string) => page.getByRole("separator", { name: `Resize ${name}`, exact: true });
const order = (page: Page) => page.locator("#storybook-root thead th").evaluateAll((cells) => cells.map((th) => th.textContent).filter(Boolean).join(" "));
const widths = (page: Page) => page.locator("#storybook-root tbody tr[data-row-id]").first().locator("> *").evaluateAll((cells) => cells.map((c) => Math.round(c.getBoundingClientRect().width)));
const reports = (page: Page) => page.evaluate(() => (window as unknown as { log?: { reports: unknown[] } }).log?.reports.length ?? 0);
const middle = async (el: Locator) => {
  const box = (await el.boundingBox())!;
  return { x: box.x + box.width / 2, y: box.y + box.height / 2, box };
};
const drag = async (page: Page, el: Locator, by: number, { drop = true } = {}) => {
  const { x, y } = await middle(el);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + by / 2, y, { steps: 4 });
  await page.mouse.move(x + by, y, { steps: 4 });
  if (drop) await page.mouse.up();
};

test("a width that is dragged moves no other column, and the line stays under the pointer @interaction", async ({ page }) => {
  await open(page, "widths-and-order");
  expect(await widths(page)).toEqual([112, 152, 88, 128, 104, 128, 128]);
  const from = await middle(handle(page, "Counterparty"));
  await drag(page, handle(page, "Counterparty"), 70, { drop: false });
  expect((await middle(handle(page, "Counterparty"))).x).toBeCloseTo(from.x + 70, 0);
  await expect(handle(page, "Counterparty")).toHaveAttribute("aria-valuetext", "222 pixels");
  expect(await reports(page)).toBe(0);
  await page.mouse.up();
  expect(await reports(page)).toBe(1);
  expect(await widths(page)).toEqual([112, 222, 88, 128, 104, 128, 128]);
  // Narrower than the first width, and past the least.
  await drag(page, handle(page, "Counterparty"), -300);
  expect(await widths(page)).toEqual([112, 64, 88, 128, 104, 128, 128]);
  await handle(page, "Counterparty").dblclick();
  expect(await widths(page)).toEqual([112, 152, 88, 128, 104, 128, 128]);
});

test("room that is left goes to no column, and has the ground of its row @interaction", async ({ page }) => {
  await open(page, "room-left");
  const before = await widths(page);
  expect(before.slice(1)).toEqual([112, 152, 88, 128]);
  const table = page.getByRole("table");
  const wide = (await table.boundingBox())!.width;
  await handle(page, "Trade").focus();
  await page.keyboard.press("Shift+ArrowRight");
  expect((await widths(page)).slice(1)).toEqual([144, 152, 88, 128]);
  expect((await table.boundingBox())!.width).toBe(wide);
  // The selected row, and one that is not: at the far end each is as its last cell.
  const same = await page.locator("#storybook-root tbody tr").evaluateAll((rows) =>
    rows.map((row) => getComputedStyle(row, "::after").backgroundColor === getComputedStyle(row.lastElementChild!).backgroundColor),
  );
  expect(same).not.toContain(false);
});

test("with lastColumnFills the last column takes that room, and every other edge still follows the pointer (D239) @interaction", async ({ page }) => {
  await open(page, "last-column-fills");
  const table = page.getByRole("table");
  const wide = (await table.boundingBox())!.width;
  const total = async () => (await widths(page)).reduce((a, b) => a + b, 0);
  const before = await widths(page);
  expect(before.slice(1, 4)).toEqual([112, 152, 88]);
  expect(before[4]).toBeGreaterThan(300);
  expect(Math.abs((await total()) - wide)).toBeLessThanOrEqual(2);
  await expect(handle(page, "Amount")).toHaveCount(0);

  const from = await middle(handle(page, "Counterparty"));
  await drag(page, handle(page, "Counterparty"), 70);
  expect((await middle(handle(page, "Counterparty"))).x).toBeCloseTo(from.x + 70, 0);
  expect((await widths(page)).slice(1)).toEqual([112, 222, 88, before[4] - 70]);
  expect((await table.boundingBox())!.width).toBe(wide);
  // The room of a handle is not kept in it.
  const ends = await page.locator("#storybook-root tbody tr").first().locator("> *").evaluateAll((cells) => cells.slice(-2).map((c) => getComputedStyle(c).paddingInlineEnd));
  expect(ends[1]).toBe(ends[0]);
  // No spare cell after it.
  const spare = await page.locator("#storybook-root tbody tr").first().evaluate((row) => getComputedStyle(row, "::after").content);
  expect(spare).toBe("none");
});

test("the focus stays on a column that its keys move to the end and back (D239) @interaction", async ({ page }) => {
  await open(page, "last-column-keeps-its-width");
  const at = () => page.evaluate(() => [document.activeElement!.getAttribute("role") ?? document.activeElement!.tagName, document.activeElement!.closest("th")?.textContent]);
  // Neither of the two sorts, so the header itself takes the focus at the end.
  await handle(page, "Trader").focus();
  await page.keyboard.press("Alt+ArrowRight");
  await expect.poll(at).toEqual(["TH", "Trader"]);
  await page.keyboard.press("Alt+ArrowLeft");
  await expect.poll(at).toEqual(["separator", "Trader"]);
});

test("with less room the table scrolls and the last column keeps its own width (D239) @interaction", async ({ page }) => {
  await open(page, "last-column-keeps-its-width");
  expect(await widths(page)).toEqual([112, 152, 88, 128, 104, 128, 128]);
  const scrolls = () => page.getByRole("region", { name: "Trades" }).evaluate((el) => el.scrollWidth > el.clientWidth);
  expect(await scrolls()).toBe(true);
  // A wider one adds to the table, during the drag too.
  await drag(page, handle(page, "Counterparty"), 60, { drop: false });
  await expect.poll(() => widths(page)).toEqual([112, 212, 88, 128, 104, 128, 128]);
  await page.mouse.up();
  expect(await widths(page)).toEqual([112, 212, 88, 128, 104, 128, 128]);
  // Room comes: the last one takes it, and gives it back.
  const room = (width: string) => page.getByRole("region", { name: "Trades" }).evaluate((el, w) => void (el.parentElement!.style.inlineSize = w), width);
  await room("960px");
  await expect.poll(async () => (await widths(page)).at(-1)).toBeGreaterThan(150);
  await room("640px");
  await expect.poll(async () => (await widths(page)).at(-1)).toBe(128);
});

test("a width given as a length on the header follows the density, with handles too (D239) @interaction", async ({ page }) => {
  await open(page, "widths-that-follow-the-density");
  const [roomy, compact] = await page.locator("#storybook-root table").evaluateAll((tables) =>
    tables.map((t) => {
      const cell = t.querySelector<HTMLElement>("tbody td, tbody th")!;
      const style = getComputedStyle(cell);
      return { cell: cell.getBoundingClientRect().width, text: Number.parseFloat(style.width) - Number.parseFloat(style.paddingInlineStart) - Number.parseFloat(style.paddingInlineEnd), pad: style.paddingInlineStart };
    }),
  );
  expect(compact.cell).toBeLessThan(roomy.cell);
  // And the text it was written for fits, 8 characters in the first column.
  const cut = await page.locator("#storybook-root tbody :is(th, td):not(:last-child)").evaluateAll((cells) => cells.filter((c) => c.scrollWidth > c.clientWidth).map((c) => c.textContent));
  expect(cut).toEqual([]);
  const first = page.getByRole("separator", { name: "Resize Trade" }).nth(1);
  await first.focus();
  await page.keyboard.press("Shift+ArrowRight");
  const now = () => page.locator("#storybook-root table").nth(1).locator("tbody th").first().evaluate((el) => el.getBoundingClientRect().width);
  expect(await now()).toBeCloseTo(Math.round(compact.cell) + 32, 0);
  await page.keyboard.press("Enter");
  expect(await now()).toBeCloseTo(compact.cell, 1);
});

test("the ground of a row fades, its pinned cells and the spare one too (D239) @interaction", async ({ page }) => {
  await open(page, "grid-with-pinned-columns");
  const seen = await page.locator("#storybook-root tbody tr:not([data-selected])").first().evaluate(async (row: HTMLElement) => {
    row.style.transition = "--psi-table-row-bg 400ms linear";
    row.style.setProperty("--psi-table-row-bg", "rgb(255 0 0 / 0)");
    getComputedStyle(row).getPropertyValue("--psi-table-row-bg");
    row.style.setProperty("--psi-table-row-bg", "rgb(255 0 0)");
    const animation = row.getAnimations()[0];
    if (!animation) return null;
    animation.pause();
    animation.currentTime = 200;
    const loose = getComputedStyle(row.lastElementChild!).backgroundColor;
    const pinned = getComputedStyle(row.children[1]).backgroundImage;
    const spare = getComputedStyle(row, "::after").backgroundColor;
    return { loose, pinned, spare };
  });
  expect(seen).not.toBeNull();
  const half = /rgba\(255, 0, 0, 0\.(49|5)\d*\)/;
  expect(seen!.loose).toMatch(half);
  expect(seen!.spare).toMatch(half);
  expect(seen!.pinned).toMatch(half);
});

test("the handle is 24px wide and is what a press meets on either side of the edge @interaction", async ({ page }) => {
  for (const story of ["widths-and-order", "grid-with-pinned-columns"]) {
    await open(page, story);
    for (const name of ["Trade", "Counterparty", "Side"]) {
      const { box, y } = await middle(handle(page, name));
      expect(box.width).toBe(24);
      expect(box.height).toBeGreaterThanOrEqual(24);
      const met = await page.evaluate(
        ([l, r, y]) => [l + 1, r - 1].map((x) => document.elementFromPoint(x, y)?.closest("[role=separator]")?.getAttribute("aria-labelledby")),
        [box.x, box.x + box.width, y],
      );
      const own = await handle(page, name).getAttribute("aria-labelledby");
      expect(met, `${story} ${name}`).toEqual([own, own]);
    }
  }
});

test("no handle lies on a label or a sort button, at any size @interaction", async ({ page }) => {
  for (const story of ["widths-and-order", "room-left", "ends-with-a-number", "small"]) {
    await open(page, story);
    const over = await page.locator("#storybook-root thead").evaluate((head) => {
      const handles = [...head.querySelectorAll("[role=separator]")].map((el) => el.getBoundingClientRect());
      const labels = [...head.querySelectorAll("th")].flatMap((th) => {
        const button = th.querySelector("button");
        if (button) return [button.getBoundingClientRect()];
        const range = document.createRange();
        const label = th.querySelector("span");
        if (!label) return [];
        range.selectNodeContents(label);
        return [range.getBoundingClientRect()];
      });
      return labels.filter((l) => handles.some((h) => l.left < h.right - 0.5 && l.right > h.left + 0.5)).length;
    });
    expect(over, story).toBe(0);
  }
});

test("a header is dragged by its sort button to where the line is, and does not sort @interaction", async ({ page }) => {
  await open(page, "widths-and-order");
  const to = await middle(header(page, "Amount"));
  const from = await middle(page.getByRole("button", { name: "Trade" }));
  await drag(page, page.getByRole("button", { name: "Trade" }), to.x + 20 - from.x, { drop: false });
  await expect(header(page, "Rate")).toHaveAttribute("data-psi-table-drop", "start");
  await page.mouse.up();
  expect(await order(page)).toBe("Counterparty Side Amount Trade Rate Trader Settles");
  await expect(header(page, "Trade")).toHaveAttribute("aria-sort", "none");
  await expect(page.locator("[data-psi-table-moves]")).toHaveText("Trade, column 4 of 7");
  await page.getByRole("button", { name: "Trade" }).click();
  await expect(header(page, "Trade")).toHaveAttribute("aria-sort", "ascending");
});

test("near the edge the table scrolls, and Escape leaves the columns as they were @interaction", async ({ page }) => {
  await open(page, "widths-and-order");
  const box = page.getByRole("region", { name: "Trades" });
  const view = (await box.boundingBox())!;
  const { x, y } = await middle(page.getByRole("button", { name: "Trade" }));
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(view.x + view.width - 6, y, { steps: 6 });
  await expect.poll(() => box.evaluate((el) => el.scrollWidth - el.clientWidth - el.scrollLeft)).toBeLessThanOrEqual(1);
  await expect(header(page, "Settles")).toHaveAttribute("data-psi-table-drop", "end");
  await page.keyboard.press("Escape");
  await page.mouse.up();
  expect(await reports(page)).toBe(0);
  await expect(page.locator("[data-psi-table-drop], [data-psi-table-held], [data-psi-table-dragging]")).toHaveCount(0);
});

test("Alt with an arrow keeps the focus on the column, in view @interaction", async ({ page }) => {
  await open(page, "grid-with-pinned-columns");
  await page.getByRole("button", { name: "Side" }).focus();
  for (let i = 0; i < 4; i++) await page.keyboard.press("Alt+ArrowRight");
  expect(await order(page)).toBe("Trade Counterparty Amount Rate Trader Settles Side");
  await expect(page.getByRole("button", { name: "Side" })).toBeFocused();
  const view = (await page.getByRole("region").boundingBox())!;
  const seen = async () => {
    const { box } = await middle(header(page, "Side"));
    const pins = (await middle(header(page, "Counterparty"))).box;
    return box.x >= pins.x + pins.width - 1 && box.x + box.width <= view.x + view.width + 1;
  };
  expect(await seen()).toBe(true);
  for (let i = 0; i < 6; i++) await page.keyboard.press("Alt+ArrowLeft");
  // Not among the pinned ones.
  expect(await order(page)).toBe("Trade Counterparty Side Amount Rate Trader Settles");
  expect(await seen()).toBe(true);
  // The arrows go on from there.
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("button", { name: "Amount" })).toBeFocused();
});

test("a pinned column takes the ones after it along, and stops before it lets go @interaction", async ({ page }) => {
  await open(page, "grid-with-pinned-columns");
  await page.getByRole("region").evaluate((el) => el.scrollTo({ left: 200, behavior: "instant" }));
  await drag(page, handle(page, "Trade"), 40);
  const trade = await middle(header(page, "Trade"));
  await expect.poll(async () => (await middle(header(page, "Counterparty"))).box.x).toBeCloseTo(trade.box.x + trade.box.width, 0);
  await handle(page, "Trade").focus();
  await page.keyboard.press("End");
  // Both columns and the checkbox: still held, and at most 60% of the view.
  await expect(page.getByRole("grid")).toHaveAttribute("data-psi-table-pinned", "3");
  const ends = await middle(header(page, "Counterparty"));
  const view = (await page.getByRole("region").boundingBox())!;
  expect(ends.box.x + ends.box.width - view.x).toBeLessThanOrEqual(view.width * 0.6 + 1);
});

test("from right to left the drag and the arrows follow the screen @interaction", async ({ page }) => {
  await open(page, "right-to-left");
  await drag(page, handle(page, "Side"), -40);
  expect((await widths(page))[2]).toBe(128);
  await handle(page, "Side").focus();
  await page.keyboard.press("ArrowLeft");
  expect((await widths(page))[2]).toBe(136);
  await page.keyboard.press("Alt+ArrowLeft");
  expect(await order(page)).toBe("Trade Counterparty Amount Side Rate Trader Settles");
  await drag(page, page.getByRole("button", { name: "Side" }), 150);
  expect(await order(page)).toBe("Trade Counterparty Side Amount Rate Trader Settles");
});

test("no row renders while a width is dragged, nor for the width @interaction", async ({ page }) => {
  await open(page, "many-rows");
  const drawn = () => page.evaluate(() => (window as unknown as { log: { rows: number } }).log.rows);
  const before = await drawn();
  await drag(page, handle(page, "Amount"), 60);
  expect(await reports(page)).toBe(1);
  expect(await drawn()).toBe(before);
});

test("a column under a grouped header has its width and stays in its group @interaction", async ({ page }) => {
  await open(page, "grouped-header");
  await drag(page, handle(page, "Side"), 30);
  const [side, amount] = [await middle(header(page, "Side")), await middle(header(page, "Amount"))];
  expect([side.box.width, amount.box.width]).toEqual([118, 128]);
  await drag(page, header(page, "Side"), 400);
  await expect(header(page, "Side")).toBeVisible();
  const last = await middle(header(page, "Side"));
  const group = await middle(header(page, "Deal"));
  expect(last.box.x + last.box.width).toBeCloseTo(group.box.x + group.box.width, 0);
});

test("what does not fit ends in an ellipsis inside its cell @interaction", async ({ page }) => {
  await open(page, "narrow");
  const over = await page.locator("#storybook-root thead th").evaluateAll((cells) =>
    cells.filter((th) => {
      const label = th.firstElementChild!.getBoundingClientRect();
      return label.right > th.getBoundingClientRect().right;
    }).length,
  );
  expect(over).toBe(0);
  // Longer than its room, and cut there: an amount in its cell, a label in its header.
  const cut = await page.locator("#storybook-root").evaluate((root) =>
    ["tbody td[data-numeric]", "thead th > span:first-child"].map((of) => {
      const el = root.querySelector(of)!;
      const inner = el.querySelector("button > span") ?? el;
      const { overflowX, textOverflow, paddingInlineStart, paddingInlineEnd } = getComputedStyle(inner);
      // The text itself: scrollWidth has the padding at the end in one browser and not in another.
      const text = document.createRange();
      text.selectNodeContents(inner);
      const room = inner.clientWidth - parseFloat(paddingInlineStart) - parseFloat(paddingInlineEnd);
      return [text.getBoundingClientRect().width > room, overflowX !== "visible", textOverflow];
    }),
  );
  expect(cut).toEqual([[true, true, "ellipsis"], [true, true, "ellipsis"]]);
  const heights = await page.locator("#storybook-root thead th").evaluateAll((cells) => cells.map((th) => th.getBoundingClientRect().height));
  expect(new Set(heights)).toEqual(new Set([40]));
});

test("a least width holds in the auto layout @interaction", async ({ page }) => {
  await open(page, "least-width");
  const [without, with_] = await page.locator("#storybook-root thead th:first-child").evaluateAll((cells) => cells.map((c) => c.getBoundingClientRect().width));
  expect(without).toBeLessThan(150);
  expect(with_).toBeGreaterThanOrEqual(160);
});

test("the header's name is its label alone @interaction", async ({ page }) => {
  chromiumOnly(TOOL.tree);
  await open(page, "widths-and-order");
  const cdp = await page.context().newCDPSession(page);
  const { nodes } = (await cdp.send("Accessibility.getFullAXTree")) as { nodes: { role?: { value: string }; name?: { value: string }; ignored: boolean }[] };
  const named = (role: string) => nodes.filter((n) => !n.ignored && n.role?.value === role).map((n) => n.name?.value);
  expect(named("columnheader")).toEqual(["Trade", "Counterparty", "Side", "Amount", "Rate", "Trader", "Settles"]);
  expect([...named("splitter"), ...named("separator")].slice(0, 2)).toEqual(["Resize Trade", "Resize Counterparty"]);
});

test("the line is there in high contrast @interaction", async ({ page }) => {
  notIn(["webkit"], NO_FORCED_COLOURS);
  await page.emulateMedia({ forcedColors: "active" });
  await open(page, "widths-and-order");
  const line = () => handle(page, "Trade").evaluate((el) => [getComputedStyle(el, "::before").backgroundColor, getComputedStyle(el.closest("th")!).backgroundColor]);
  const [rest, ground] = await line();
  expect(rest).not.toBe(ground);
  await handle(page, "Trade").hover();
  await expect.poll(async () => (await line())[0]).not.toBe(rest);
});
