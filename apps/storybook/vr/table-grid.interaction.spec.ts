import { test, expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import { chromiumOnly, engine, NO_FORCED_COLOURS, notIn, TOOL } from "./engines.ts";

/** D220 — what jsdom cannot show of a grid's keys and its pinned columns: where Tab
 * goes, what is scrolled to, and what lies over what. */

const open = (page: Page, id: string, globals = "theme:light") =>
  page.goto(`/iframe.html?id=data-table-grid--${id}&globals=${globals}`, { waitUntil: "networkidle" });
const press = async (page: Page, ...keys: string[]) => {
  for (const key of keys) await page.keyboard.press(key);
};

/** The cell with the focus: its row's id, its place in the row, whether a control in
 * it has the focus, and whether nothing covers any of it. */
const focused = (page: Page) =>
  page.evaluate(() => {
    const el = document.activeElement!;
    const cell = el.closest<HTMLTableCellElement>("td, th");
    if (!cell) return { row: undefined, column: -1, inside: false, clear: false, label: el.getAttribute("aria-label") };
    const box = cell.getBoundingClientRect();
    const view = cell.closest("table")!.parentElement!.getBoundingClientRect();
    const [x, y] = [box.left + box.width / 2, box.top + box.height / 2];
    const seen = ([x, y]: number[]) => cell.contains(document.elementFromPoint(x, y));
    return {
      row: (cell.parentElement as HTMLElement).dataset.rowId ?? "head",
      column: cell.cellIndex,
      inside: el !== cell,
      // By measure at the far edges: a scrollbar that WebKit draws over the last row or column answers there.
      // Half a pixel is let pass: columns are fractions of one wide, and a scroller may stop only at whole ones.
      clear: [[box.left + 2, y], [x, box.top + 2]].every(seen) && box.bottom <= view.bottom + 0.5 && box.right <= view.right + 0.5,
      // For the message of a check that fails.
      past: [box.right - view.right, box.bottom - view.bottom],
      label: el.getAttribute("aria-label"),
    };
  });

test("Tab stops once, and comes back to the cell it left @interaction", async ({ page }) => {
  await open(page, "keys");
  await page.getByLabel("Before").focus();
  await press(page, "Tab");
  expect(await focused(page)).toMatchObject({ row: "T-1041", column: 0, inside: true, clear: true });
  await press(page, "ArrowDown", "ArrowRight", "ArrowRight", "ArrowRight");
  await press(page, "Tab");
  await expect(page.getByLabel("After")).toBeFocused();
  await press(page, "Shift+Tab");
  expect(await focused(page)).toMatchObject({ row: "T-1042", column: 3, inside: false });
  await press(page, "Shift+Tab");
  await expect(page.getByLabel("Before")).toBeFocused();
});

test("a cell with the focus is never behind the header or a pinned column @interaction", async ({ page }) => {
  await open(page, "keys");
  await page.getByLabel("Before").focus();
  await press(page, "Tab");
  const walk = [
    "End", "ArrowDown", "ArrowLeft", "ArrowLeft", "ArrowLeft", "ArrowLeft", "ArrowLeft", "ArrowLeft", "ArrowLeft",
    "PageDown", "PageDown", "End", "ArrowUp", "ArrowUp", "PageUp", "ArrowLeft", "ArrowLeft", "ArrowLeft", "ArrowLeft",
    "Control+End", "ArrowUp", "PageUp", "Home", "ArrowRight", "ArrowRight", "ArrowRight", "Control+Home", "ArrowUp", "End",
  ];
  for (const key of walk) {
    await press(page, key);
    expect(await focused(page), `after ${key}`).toMatchObject({ clear: true });
  }
});

test("Page Down goes by what the view shows, and Ctrl+End to the last cell @interaction", async ({ page }) => {
  await open(page, "keys");
  await page.getByLabel("Before").focus();
  await press(page, "Tab", "ArrowRight");
  // 320px less the borders and a 40px header: six whole rows of 40.
  await press(page, "PageDown");
  expect(await focused(page)).toMatchObject({ row: "T-1046", column: 1 });
  await press(page, "PageDown");
  expect(await focused(page)).toMatchObject({ row: "T-1051" });
  await press(page, "PageUp", "PageUp");
  expect(await focused(page)).toMatchObject({ row: "T-1041" });
  await press(page, "Control+End");
  expect(await focused(page)).toMatchObject({ row: "T-1440", column: 9, label: "Close T-1440" });
});

test("the keys work in a scroller of the app's own, which does not know of the pinned columns @interaction", async ({ page }) => {
  await open(page, "own-scroller");
  await page.evaluate(() => document.querySelector<HTMLElement>("[data-psi-table-grid-edge]")!.focus());
  for (const key of ["End", "ArrowLeft", "ArrowLeft", "ArrowLeft", "ArrowLeft", "ArrowLeft", "ArrowLeft", "PageDown", "PageDown", "PageUp", "ArrowUp", "ArrowUp"]) {
    await press(page, key);
    expect(await focused(page), `after ${key}`).toMatchObject({ clear: true });
  }
});

test("a cell with the focus is clear of the header and of a sticky banner above it @interaction", async ({ page }) => {
  await open(page, "under-a-banner");
  await page.evaluate(() => document.querySelector<HTMLElement>("[data-psi-table-grid-edge]")!.focus());
  const seen = () =>
    page.evaluate(() => {
      const cell = document.activeElement!.closest<HTMLElement>("td, th")!;
      const box = cell.getBoundingClientRect();
      const head = cell.closest("table")!.tHead!;
      const main = document.getElementById("main")!.getBoundingClientRect();
      return { inHead: head.contains(cell), above: box.top - head.getBoundingClientRect().bottom, below: main.bottom - box.bottom };
    });
  await press(page, "ArrowRight");
  for (const key of ["PageDown", "PageDown", "PageDown", "PageUp", "ArrowUp", "ArrowUp", "PageUp", "Control+End", "PageUp", "ArrowUp"]) {
    await press(page, key);
    const at = await seen();
    expect(at.inHead, `after ${key}`).toBe(false);
    expect(at.above, `after ${key}`).toBeGreaterThanOrEqual(-0.5);
    expect(at.below, `after ${key}`).toBeGreaterThanOrEqual(-0.5);
  }
});

test("the focus stays on its cell through live changes and a new order, and the row's removal moves it to the next @interaction", async ({ page }) => {
  await open(page, "keys");
  await page.getByLabel("Before").focus();
  await press(page, "Tab", "ArrowDown", "End");
  expect(await focused(page)).toMatchObject({ row: "T-1042", label: "Close T-1042" });
  const feed = (what: "change" | "drop", value: number | string) =>
    page.evaluate(([w, v]) => (window as unknown as Record<string, (x: unknown) => void>)[w](v), [what, value] as const);
  await feed("change", 2);
  // Sorted by a click: the focus goes to the button, and back.
  await page.getByRole("button", { name: "Amount" }).click();
  await feed("change", 3);
  await press(page, "ArrowDown");
  const here = await focused(page);
  await feed("change", 1);
  await expect.poll(() => focused(page).then((f) => f.row)).toBe(here.row);
  const next = await page.evaluate(() => (document.activeElement!.closest("tr")!.nextElementSibling as HTMLElement).dataset.rowId);
  await feed("drop", here.row!);
  await expect.poll(() => focused(page).then((f) => f.row)).toBe(next);
});

test("a removed row's focus goes to a cell, so Enter does not press the next row's button @interaction", async ({ page }) => {
  await open(page, "keys");
  await page.getByLabel("Before").focus();
  await press(page, "Tab", "End");
  expect(await focused(page)).toMatchObject({ row: "T-1041", inside: true });
  await page.evaluate(() => (window as unknown as { drop: (id: string) => void }).drop("T-1041"));
  await expect.poll(() => focused(page)).toMatchObject({ row: "T-1042", column: 9, inside: false });
  await press(page, "Enter");
  expect(await focused(page)).toMatchObject({ row: "T-1042", inside: true });
});

test("a sort button and a checkbox work at once, and Shift+Space selects from any cell @interaction", async ({ page }) => {
  await open(page, "keys");
  await page.getByLabel("Before").focus();
  await press(page, "Tab", "Space");
  await expect(page.locator('tr[data-row-id="T-1041"]')).toHaveAttribute("aria-selected", "true");
  await press(page, "ArrowRight", "Shift+Space");
  await expect(page.locator('tr[data-row-id="T-1041"]')).toHaveAttribute("aria-selected", "false");
  await press(page, "ArrowUp", "Enter", "Enter");
  await expect(page.locator("[role=region] thead th").nth(1)).toHaveAttribute("aria-sort", "descending");
  await expect(page.getByRole("button", { name: "Trade", exact: true })).toBeFocused();
});

test("a cell with a field or two buttons is entered and left @interaction", async ({ page }) => {
  await open(page, "in-the-cells");
  await page.evaluate(() => document.querySelector<HTMLElement>("[data-psi-table-grid-edge]")!.focus());
  await press(page, "ArrowRight", "ArrowRight");
  expect(await focused(page)).toMatchObject({ row: "a", column: 2, inside: false });
  await press(page, "Enter", "ArrowLeft", "Home");
  await expect(page.getByLabel("Amount of a")).toBeFocused();
  await press(page, "Escape", "ArrowRight", "Enter");
  await expect(page.getByLabel("Edit a")).toBeFocused();
  await press(page, "Tab");
  await expect(page.getByLabel("Delete a")).toBeFocused();
  await press(page, "Enter");
  await expect(page.locator("[data-log]")).toHaveText("delete a");
  await press(page, "Shift+Tab", "Shift+Tab");
  expect(await focused(page)).toMatchObject({ row: "a", column: 3, inside: false });
});

test("a menu opens with Enter, keeps its own arrows, and gives the focus back to its cell @interaction", async ({ page }) => {
  await open(page, "in-the-cells");
  await page.evaluate(() => document.querySelector<HTMLElement>("[data-psi-table-grid-edge]")!.focus());
  await press(page, "End");
  await expect(page.getByRole("button", { name: "More of a" })).toBeFocused();
  await press(page, "Enter");
  await expect(page.getByRole("menuitem", { name: "Copy" })).toBeFocused();
  await press(page, "ArrowDown");
  await expect(page.getByRole("menuitem", { name: "Send" })).toBeFocused();
  await press(page, "Escape");
  await expect(page.getByRole("button", { name: "More of a" })).toBeFocused();
  await press(page, "ArrowDown");
  await expect(page.getByRole("button", { name: "More of b" })).toBeFocused();
  // b is open: its detail is the next row.
  await press(page, "ArrowDown", "Enter");
  await expect(page.getByRole("button", { name: "Note on b" })).toBeFocused();
});

test("Shift+Space on a row's button selects the row and does not press the button @interaction", async ({ page }) => {
  await open(page, "actions");
  await page.evaluate(() => document.querySelector<HTMLElement>("[data-psi-table-grid-edge]")!.focus());
  await press(page, "ArrowRight", "ArrowRight");
  await expect(page.getByRole("button", { name: "Fill a" })).toBeFocused();
  await press(page, "Shift+Space");
  await expect(page.locator('tr[data-row-id="a"]')).toHaveAttribute("aria-selected", "true");
  await expect(page.locator("[data-log]")).toHaveText("");
  // The key alone is the button's. It turns itself off, and its cell keeps the focus.
  await press(page, "Space");
  await expect(page.locator("[data-log]")).toHaveText("a");
  await expect.poll(() => focused(page)).toMatchObject({ row: "a", column: 2, inside: false });
  await press(page, "ArrowDown");
  await expect(page.getByRole("button", { name: "Fill b" })).toBeFocused();
});

test("a dialog that deletes the row gives the focus to the row in its place @interaction", async ({ page }) => {
  await open(page, "actions");
  await page.evaluate(() => document.querySelector<HTMLElement>("[data-psi-table-grid-edge]")!.focus());
  await press(page, "ArrowDown", "End", "Enter");
  await page.getByRole("button", { name: "Yes" }).click();
  await expect(page.locator('tr[data-row-id="b"]')).toHaveCount(0);
  await expect.poll(() => focused(page)).toMatchObject({ row: "c", column: 3, inside: false });
});

/** The sideways place of every pinned cell, before and after the table scrolls. */
for (const story of ["pinned", "pinned-compact", "pinned-right-to-left", "pinned-groups"]) {
  test(`${story}: the pinned cells stay and nothing shows through them @interaction`, async ({ page }) => {
    await open(page, story);
    const m = await page.locator("[role=region]").evaluate(async (box) => {
      const rtl = getComputedStyle(box).direction === "rtl";
      const table = box.querySelector("table")!;
      const held = Number(table.getAttribute("data-psi-table-pinned"));
      const cells = [...table.querySelectorAll<HTMLElement>("tbody tr:nth-child(3) > *")].slice(0, held);
      const head = [...table.querySelectorAll<HTMLElement>("thead [data-psi-table-pinned]")];
      const places = () => [...cells, ...head].map((c) => Math.round(c.getBoundingClientRect()[rtl ? "right" : "left"]));
      box.scrollTo({ left: 0, behavior: "instant" });
      await new Promise(requestAnimationFrame);
      const before = places();
      box.scrollTo({ left: rtl ? -250 : 250, behavior: "instant" });
      await new Promise(requestAnimationFrame);
      const alpha = (c: Element) => getComputedStyle(c).backgroundColor;
      const edge = cells.at(-1)!.getBoundingClientRect();
      return {
        held,
        before,
        after: places(),
        ground: [...new Set([...cells, ...head].map(alpha))],
        // What is seen just inside the last pinned cell belongs to it.
        onTop: cells.at(-1)!.contains(document.elementFromPoint(rtl ? edge.left + 2 : edge.right - 2, edge.top + edge.height / 2)),
        // The body's columns and the header's are the same.
        aligned: cells.at(-1)!.offsetLeft,
      };
    });
    expect(m.held).toBe(story === "pinned-groups" ? 2 : 3);
    expect(m.after).toEqual(m.before);
    expect(m.onTop).toBe(true);
    expect(m.ground).toHaveLength(1);
    expect(m.ground[0]).not.toMatch(/(, 0\)|\/ 0\)|transparent)/);
  });
}

test("on a narrow screen fewer columns stay, and none when only the checkbox would @interaction", async ({ page }) => {
  await open(page, "pinned-narrow");
  const table = page.locator("[role=region] > table");
  await expect(table).toHaveAttribute("data-psi-table-pinned", "2");
  await page.locator("[role=region]").evaluate((box) => (box.style.maxInlineSize = "200px"));
  await expect(table).not.toHaveAttribute("data-psi-table-pinned", /./);
  await page.locator("[role=region]").evaluate((box) => (box.style.maxInlineSize = "640px"));
  await expect(table).toHaveAttribute("data-psi-table-pinned", "3");
});

test("a control reached without the grid's keys is clear of the pinned columns too @interaction", async ({ page }) => {
  await open(page, "keys");
  const m = await page.locator("[role=region]").evaluate((box) => {
    const [from, button] = [...box.querySelectorAll<HTMLElement>("thead button")];
    box.scrollTo({ left: 400, behavior: "instant" });
    from.focus();
    button.focus();
    const pinned = [...box.querySelectorAll("thead [data-psi-table-pinned]")].at(-1)!.getBoundingClientRect().right;
    return button.getBoundingClientRect().left - pinned;
  });
  expect(m).toBeGreaterThanOrEqual(0);
});

test("hover and selection look the same on a pinned cell as beside it @interaction", async ({ page }) => {
  await open(page, "pinned");
  const colours = async (id: string) => {
    const row = page.locator(`tr[data-row-id="${id}"]`);
    const shot = async (n: number) => {
      const box = (await row.locator("> *").nth(n).boundingBox())!;
      const png = await page.screenshot({ clip: { x: Math.round(box.x + box.width - 8), y: Math.round(box.y + 6), width: 1, height: 1 } });
      return page.evaluate(async (src) => {
        const img = new Image();
        img.src = src;
        await img.decode();
        const c = document.createElement("canvas").getContext("2d")!;
        c.drawImage(img, 0, 0);
        return [...c.getImageData(0, 0, 1, 1).data].slice(0, 3);
      }, `data:image/png;base64,${png.toString("base64")}`);
    };
    return { pinned: await shot(2), loose: await shot(5) };
  };
  const close = (c: { pinned: number[]; loose: number[] }, what: string) =>
    c.pinned.forEach((v, i) => expect(Math.abs(v - c.loose[i]), `${what}: ${c.pinned} beside ${c.loose}`).toBeLessThanOrEqual(1));
  const rest = await colours("T-1047");
  close(rest, "at rest");
  const selected = await colours("T-1045");
  close(selected, "selected");
  expect(selected.pinned).not.toEqual(rest.pinned);
  await page.locator('tr[data-row-id="T-1047"] > :nth-child(6)').hover();
  const hover = await colours("T-1047");
  close(hover, "hover");
  expect(hover.pinned).not.toEqual(rest.pinned);
});

test("on paper no column is pinned @interaction", async ({ page }) => {
  await open(page, "pinned");
  await page.emulateMedia({ media: "print" });
  const off = await page.locator("[role=region] > table").evaluate((table) => {
    const [first, second] = [...table.querySelectorAll<HTMLElement>("tbody tr:first-child > *")].slice(1, 3).map((c) => c.getBoundingClientRect());
    return [Math.round(first.left - table.getBoundingClientRect().left), Math.round(second.left - first.right)];
  });
  expect(off[1]).toBe(0);
  expect(off[0]).toBeLessThan(60);
});

test("forced colours: a pinned cell keeps an opaque ground, and its edge @interaction", async ({ page }) => {
  notIn(["webkit"], NO_FORCED_COLOURS);
  await page.emulateMedia({ forcedColors: "active" });
  await open(page, "pinned");
  const m = await page.locator('tr[data-row-id="T-1045"] > :nth-child(3)').evaluate((cell) => ({
    ground: getComputedStyle(cell).backgroundColor,
    canvas: getComputedStyle(document.body).backgroundColor,
    edge: getComputedStyle(cell, "::after").borderInlineEndWidth,
  }));
  expect(m.ground).not.toMatch(/(, 0\)|transparent)/);
  expect(m.edge).toBe("1px");
});

test("a container at 100% fits its pane @interaction", async ({ page }) => {
  await open(page, "fits-its-pane");
  const m = await page.locator("[data-pane]").evaluate((pane) => ({
    box: pane.firstElementChild!.getBoundingClientRect().height,
    spill: pane.scrollHeight - pane.clientHeight,
  }));
  expect(m).toEqual({ box: 300, spill: 0 });
});

test("the browser reads a grid with its cells, headers and selected row @interaction", async ({ page }) => {
  chromiumOnly(TOOL.tree);
  expect(engine()).toBe("chromium");
  await open(page, "pinned");
  const cdp = await page.context().newCDPSession(page);
  const { nodes } = (await cdp.send("Accessibility.getFullAXTree")) as {
    nodes: { role?: { value: string }; ignored: boolean; properties?: { name: string; value: { value: unknown } }[] }[];
  };
  const roles = nodes.filter((n) => !n.ignored).map((n) => n.role?.value);
  const count = (role: string) => roles.filter((r) => r === role).length;
  expect(count("grid")).toBe(1);
  expect(count("table")).toBe(0);
  expect(count("columnheader")).toBeGreaterThanOrEqual(9);
  expect(count("rowheader")).toBe(24);
  expect(count("gridcell")).toBeGreaterThanOrEqual(24 * 8);
  expect(nodes.filter((n) => n.role?.value === "row" && n.properties?.some((p) => p.name === "selected" && p.value.value === true))).toHaveLength(1);
});
