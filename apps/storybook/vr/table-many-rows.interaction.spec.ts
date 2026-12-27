import { test, expect } from "@playwright/test";
import type { Page } from "@playwright/test";

/** D221 — what jsdom cannot show of a table that draws only the rows in view: whether
 * the view is ever without rows, where the keys scroll to, and what lies over what. */

const open = (page: Page, id: string, globals = "theme:light") =>
  page.goto(`/iframe.html?id=data-table-many-rows--${id}&globals=${globals}`, { waitUntil: "networkidle" });
const press = async (page: Page, ...keys: string[]) => {
  for (const key of keys) await page.keyboard.press(key);
};

const twoFrames = (page: Page) => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));

/** What the table shows: how many rows are drawn, and whether every one is where its
 * number says, with no gap anywhere in the view. */
const shown = (page: Page) =>
  page.evaluate(() => {
    const table = document.querySelector<HTMLTableElement>("#storybook-root table")!;
    const body = table.tBodies[0];
    const rows = [...body.rows].filter((row) => row.getAttribute("aria-hidden") !== "true");
    const box = table.parentElement!;
    const scrolls = box.scrollHeight > box.clientHeight + 1 && getComputedStyle(box).overflowY === "auto";
    const view = scrolls ? box.getBoundingClientRect() : { top: 0, bottom: innerHeight, left: box.getBoundingClientRect().left };
    const head = table.tHead!.getBoundingClientRect();
    const start = body.getBoundingClientRect().top;
    const height = rows[0].getBoundingClientRect().height;
    const misplaced = rows.filter((row) => Math.abs(row.getBoundingClientRect().top - start - (Number(row.getAttribute("aria-rowindex")) - 2) * height) > 1).length;
    let empty = 0;
    const end = Math.min(view.bottom, body.getBoundingClientRect().bottom);
    for (let y = Math.max(head.bottom, start, view.top) + 1; y < end - 1; y += height / 2) {
      const at = document.elementFromPoint(view.left + 30, y)?.closest("tr");
      if (!at || at.getAttribute("aria-hidden") === "true") empty++;
    }
    return { drawn: rows.length, misplaced, empty, height, count: table.getAttribute("aria-rowcount"), total: Math.round(body.getBoundingClientRect().height / height) };
  });

/** The row with the focus, and whether nothing covers its cell. */
const focused = (page: Page) =>
  page.evaluate(() => {
    const cell = document.activeElement!.closest<HTMLTableCellElement>("td, th");
    if (!cell) return { row: undefined, column: -1, clear: false };
    const box = cell.getBoundingClientRect();
    const view = cell.closest("table")!.parentElement!.getBoundingClientRect();
    const [x, y] = [box.left + box.width / 2, box.top + box.height / 2];
    const seen = ([x, y]: number[]) => cell.contains(document.elementFromPoint(x, y));
    return {
      row: (cell.parentElement as HTMLElement).dataset.rowId ?? "head",
      column: cell.cellIndex,
      clear: [[box.left + 2, y], [x, box.top + 2]].every(seen) && box.bottom <= view.bottom + 0.5 && box.right <= view.right + 0.5,
    };
  });

const scrollTo = (page: Page, top: number) =>
  page.evaluate(async (top) => {
    document.querySelector<HTMLTableElement>("#storybook-root table")!.parentElement!.scrollTop = top;
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
  }, top);

// A 24px button and the row's line make 25.
for (const [story, height] of [["middle", 40], ["compact-end", 25]] as const) {
  test(`${story}: a few rows are drawn, each in its place @interaction`, async ({ page }) => {
    await open(page, story);
    const now = await shown(page);
    expect(now).toMatchObject({ misplaced: 0, empty: 0, height, count: "5001", total: 5000 });
    expect(now.drawn).toBeLessThan(40);
  });
}

test("no part of the view is without rows on any frame of a scroll @interaction", async ({ page }) => {
  await open(page, "keys");
  const empty = await page.evaluate(async () => {
    const box = document.querySelector<HTMLTableElement>("#storybook-root table")!.parentElement!;
    const body = document.querySelector<HTMLTableElement>("#storybook-root table")!.tBodies[0];
    let empty = 0;
    // In the frame that follows a scroll, after its events: what is painted then.
    for (const step of [30, 90, 400, 3000, -170, -9000, 60_000, 200_000, -100_000]) {
      for (let i = 0; i < 6; i++) {
        box.scrollTop += step;
        await new Promise((done) => requestAnimationFrame(() => {
          const view = box.getBoundingClientRect();
          const drawn = [...body.rows].filter((row) => row.getAttribute("aria-hidden") !== "true");
          const first = drawn[0].getBoundingClientRect().top;
          const last = drawn.at(-1)!.getBoundingClientRect().bottom;
          const edge = body.getBoundingClientRect();
          if (first > Math.max(view.top + 40, edge.top) + 1 || last < Math.min(view.bottom, edge.bottom) - 1) empty++;
          done(0);
        }));
      }
    }
    return empty;
  });
  expect(empty).toBe(0);
});

test("the wheel moves the list by what it says, and nothing pulls it back @interaction", async ({ page }) => {
  await open(page, "keys");
  await page.locator("#storybook-root table").hover({ position: { x: 200, y: 200 } });
  // Less than the view: Firefox takes no more than that from one turn.
  for (let i = 0; i < 20; i++) await page.mouse.wheel(0, 250);
  await expect.poll(() => page.evaluate(() => document.querySelector<HTMLTableElement>("#storybook-root table")!.parentElement!.scrollTop)).toBe(5000);
  // Safari has moved the page before it says so.
  await twoFrames(page);
  expect(await shown(page)).toMatchObject({ misplaced: 0, empty: 0 });
});

test("the keys go through the whole list, and the cell is in view each time @interaction", async ({ page }) => {
  await open(page, "keys");
  await page.getByLabel("Before").focus();
  await press(page, "Tab");
  expect(await focused(page)).toMatchObject({ row: "D-1001", column: 0, clear: true });
  // 400px less the borders and a 40px header: eight whole rows.
  await press(page, "PageDown");
  expect(await focused(page)).toMatchObject({ row: "D-1008", clear: true });
  for (let i = 0; i < 12; i++) await press(page, "PageDown");
  expect(await focused(page)).toMatchObject({ row: "D-1092", clear: true });
  expect(await shown(page)).toMatchObject({ misplaced: 0, empty: 0 });
  await press(page, "Control+End");
  expect(await focused(page)).toMatchObject({ row: "D-6000", column: 6, clear: true });
  await press(page, "PageUp", "ArrowUp");
  expect(await focused(page)).toMatchObject({ row: "D-5992", clear: true });
  await press(page, "Control+Home");
  expect(await focused(page)).toMatchObject({ row: "D-1001", column: 0, clear: true });
  for (let i = 0; i < 40; i++) await press(page, "ArrowDown");
  expect(await focused(page)).toMatchObject({ row: "D-1041", clear: true });
  expect(await shown(page)).toMatchObject({ misplaced: 0, empty: 0 });
});

test("the row with the focus stays when it is scrolled away, and the keys go on from it @interaction", async ({ page }) => {
  await open(page, "keys");
  await page.getByLabel("Before").focus();
  await press(page, "Tab", "ArrowDown", "ArrowDown");
  await scrollTo(page, 80_000);
  expect(await focused(page)).toMatchObject({ row: "D-1003" });
  expect(await shown(page)).toMatchObject({ misplaced: 0, empty: 0 });
  await press(page, "ArrowDown");
  expect(await focused(page)).toMatchObject({ row: "D-1004", clear: true });
  // Out with Tab, away, and back to the same cell.
  await press(page, "Tab");
  await expect(page.getByLabel("After")).toBeFocused();
  await scrollTo(page, 80_000);
  expect(await page.locator('[data-row-id="D-1004"]').count()).toBe(0);
  await press(page, "Shift+Tab");
  expect(await focused(page)).toMatchObject({ row: "D-1004", clear: true });
});

test("a click outside takes the focus from a row that is scrolled away @interaction", async ({ page }) => {
  await open(page, "keys");
  await page.locator('[data-row-id="D-1002"] td').nth(2).click();
  expect(await focused(page)).toMatchObject({ row: "D-1002" });
  await scrollTo(page, 80_000);
  await page.getByLabel("After").click();
  await page.keyboard.type("12");
  await expect(page.getByLabel("After")).toBeFocused();
  await expect(page.getByLabel("After")).toHaveValue("12");
  await expect(page.locator('[data-row-id="D-1002"]')).toHaveCount(0);
});

test("rows that turn out higher further on: one height, and the place is kept @interaction", async ({ page }) => {
  await open(page, "higher-further-on");
  expect(await shown(page)).toMatchObject({ height: 24, misplaced: 0 });
  // Where 24px a row shows the first high rows, and 25px does not.
  const heights = await page.evaluate(async () => {
    const table = document.querySelector<HTMLTableElement>("#storybook-root table")!;
    table.parentElement!.scrollTop = 48_700 - 900;
    const seen: number[] = [];
    for (let i = 0; i < 40; i++) {
      await new Promise(requestAnimationFrame);
      seen.push(Math.round(table.tBodies[0].getBoundingClientRect().height));
    }
    return seen;
  });
  expect(heights.filter((height, i) => i > 0 && height !== heights[i - 1]).length).toBeLessThan(2);
  expect(await shown(page)).toMatchObject({ height: 25, misplaced: 0, empty: 0, total: 5000 });
  // The row that was at the top still is.
  const top = await page.evaluate(() => document.querySelector<HTMLTableElement>("#storybook-root table")!.parentElement!.scrollTop);
  expect(Math.round(top / 25)).toBe(Math.round((48_700 - 900) / 24));

  await open(page, "higher-further-on");
  await page.locator('[data-row-id="D-1002"] td').first().click();
  await press(page, "Control+End");
  expect(await focused(page)).toMatchObject({ row: "D-6000", clear: true });
  expect(await shown(page)).toMatchObject({ height: 25, misplaced: 0, empty: 0 });
});

test("a list that is filtered and scrolled to its start stays there, whatever height its rows turn out to have @interaction", async ({ page }) => {
  await open(page, "higher-further-on");
  await scrollTo(page, 40_000);
  await page.getByRole("button", { name: "Leave out the first 1,990" }).click();
  await twoFrames(page);
  expect(await page.evaluate(() => document.querySelector("#storybook-root table")!.parentElement!.scrollTop)).toBe(0);
  expect(await shown(page)).toMatchObject({ height: 25, misplaced: 0, empty: 0, total: 3010 });
});

test("another density moves no page that has scrolled past the table @interaction", async ({ page }) => {
  await open(page, "higher-further-on");
  const after = await page.evaluate(async () => {
    const box = document.querySelector("#storybook-root table")!.parentElement!;
    const room = document.createElement("div");
    room.style.blockSize = "4000px";
    document.body.append(room);
    window.scrollTo(0, 1500);
    const settle = () => new Promise((done) => setTimeout(done, 150));
    await settle();
    const seen: number[] = [];
    for (const density of [null, "compact"]) {
      if (density) box.setAttribute("data-psi-density", density);
      else box.removeAttribute("data-psi-density");
      await settle();
      seen.push(Math.round(window.scrollY), box.scrollTop);
    }
    return seen;
  });
  expect(after).toEqual([1500, 0, 1500, 0]);
});

test("rows are drawn when something above the table goes away @interaction", async ({ page }) => {
  await open(page, "page");
  await page.getByRole("button", { name: "Close the filters" }).click();
  await expect.poll(async () => (await shown(page)).empty).toBe(0);
});

test("the header and the pinned column lie over the rows @interaction", async ({ page }) => {
  await open(page, "groups-pinned");
  expect(await shown(page)).toMatchObject({ misplaced: 0, empty: 0, height: 25 });
  const over = await page.evaluate(() => {
    const table = document.querySelector<HTMLTableElement>("#storybook-root table")!;
    const view = table.parentElement!.getBoundingClientRect();
    const head = table.tHead!.getBoundingClientRect();
    const y = head.bottom + 60;
    const pinned = document.elementFromPoint(view.left + 60, y)!.closest("td, th")!;
    const names = [...table.querySelectorAll<HTMLTableRowElement>("[data-psi-table-group-row]")].map((row) => Math.round(row.cells[0].getBoundingClientRect().left - view.left));
    return {
      head: document.elementFromPoint(view.left + 60, head.top + 10)!.closest("thead") !== null,
      pinned: (pinned as HTMLTableCellElement).cellIndex <= 1,
      scrolled: table.parentElement!.scrollLeft,
      names: [...new Set(names)],
    };
  });
  // Every group's name is at the edge, past the container's border.
  expect(over).toEqual({ head: true, pinned: true, scrolled: 160, names: [1] });
});

test("a page that scrolls shows its rows under the header that sticks to it @interaction", async ({ page }) => {
  await open(page, "page");
  expect((await shown(page)).drawn).toBeLessThan(40);
  await page.evaluate(() => window.scrollTo(0, 100_000));
  await twoFrames(page);
  expect(await shown(page)).toMatchObject({ misplaced: 0, empty: 0, total: 5000 });
});

test("a list that gets a new order all the time stays where it was scrolled to @interaction", async ({ page }) => {
  await open(page, "live-order");
  await scrollTo(page, 40_000);
  await page.getByRole("button", { name: "Start" }).click();
  for (let i = 0; i < 5; i++) {
    await page.waitForTimeout(150);
    expect(await shown(page)).toMatchObject({ misplaced: 0, empty: 0 });
  }
  expect(await page.evaluate(() => document.querySelector<HTMLTableElement>("#storybook-root table")!.parentElement!.scrollTop)).toBe(40_000);
});

test("a dialog gives the focus back to a row that a new order has moved away @interaction", async ({ page }) => {
  await open(page, "with-dialog");
  await page.getByRole("button", { name: "Close D-1002" }).click();
  await page.getByRole("button", { name: "Turn the list round" }).click();
  await page.keyboard.press("Escape");
  // On its cell in Safari, where a click focuses no button.
  await expect.poll(async () => (await focused(page)).row).toBe("D-1002");
  expect(await shown(page)).toMatchObject({ empty: 0 });
});

test("a group opens and closes with the keys, and Left goes to it from its rows @interaction", async ({ page }) => {
  await open(page, "group-keys");
  await page.getByLabel("Before").focus();
  await press(page, "Tab");
  expect(await focused(page)).toMatchObject({ row: "EUR/USD", column: 0, clear: true });
  await press(page, "ArrowDown", "Enter");
  await expect(page.locator('[data-row-id="EUR/USD Spot London"]')).toHaveAttribute("aria-expanded", "true");
  expect(await focused(page)).toMatchObject({ row: "EUR/USD Spot London", column: 0 });
  for (let i = 0; i < 30; i++) await press(page, "ArrowDown");
  await press(page, "ArrowRight", "ArrowLeft", "ArrowLeft");
  expect(await focused(page)).toMatchObject({ row: "EUR/USD Spot London", column: 0, clear: true });
  await press(page, "ArrowLeft");
  expect(await focused(page)).toMatchObject({ row: "EUR/USD", column: 0, clear: true });
  await press(page, "Space");
  await expect(page.locator('[data-row-id="EUR/USD Spot London"]')).toHaveCount(0);
  expect(await focused(page)).toMatchObject({ row: "EUR/USD", column: 0 });
});
