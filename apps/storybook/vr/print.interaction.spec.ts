import { test, expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import { chromiumOnly, TOOL } from "./engines";

/** D193 — on paper, a box that scrolls shows all of its content. The page is
 * printed to a real PDF: only there does the content break across sheets. */

const open = (page: Page, id: string) =>
  page.goto(`/iframe.html?id=${id}&globals=theme:light`, { waitUntil: "networkidle" });

/** How many sheets the page takes. Chromium writes its page objects in plain text. */
const sheets = async (page: Page) =>
  ((await page.pdf({ format: "A4" })).toString("latin1").match(/\/Type \/Page\b(?!s)/g) ?? []).length;

/** In the print layout: how tall the box is, and whether any row is past its end. */
const box = async (page: Page, rows: string) => {
  await page.emulateMedia({ media: "print" });
  const out = await page.locator("[data-psi-scroll-region], [data-psi-long-list] > div > div").first().evaluate((el, rows) => {
    const r = el.getBoundingClientRect();
    const all = [...el.querySelectorAll(rows)];
    return { height: r.height, rows: all.length, past: all.filter((e) => e.getBoundingClientRect().bottom > r.bottom + 0.5).length };
  }, rows);
  await page.emulateMedia({ media: null });
  return out;
};

test("a ScrollRegion prints every line, with a height of its own too @interaction", async ({ page }) => {
  for (const story of ["overflowing", "own-height"]) {
    await open(page, `components-scrollregion--${story}`);
    const printed = await box(page, "[data-psi-scroll-region] > div");
    expect(printed.rows, story).toBe(30);
    expect(printed.past, story).toBe(0);
    expect(printed.height, story).toBeGreaterThan(30 * 16);
  }
});

test("a ScrollRegion with an app's own height prints every line @interaction", async ({ page }) => {
  await open(page, "components-scrollregion--overflowing");
  await page.addStyleTag({ content: "[data-psi-scroll-region] { height: 200px }" });
  expect((await box(page, "[data-psi-scroll-region] > div")).past).toBe(0);
});

test("an open LongList prints over as many sheets as it needs, without its button @interaction", async ({ page }) => {
  chromiumOnly(TOOL.pdf);
  await open(page, "components-longlist--translated");
  expect(await sheets(page)).toBe(1);
  const toggle = page.getByRole("button");
  await toggle.click();
  const printed = await box(page, "li");
  expect(printed.rows).toBe(1240);
  expect(printed.past).toBe(0);
  // 1,240 lines of 22px; an A4 sheet has room for about 1,045px.
  expect(await sheets(page)).toBeGreaterThan(20);

  await page.emulateMedia({ media: "print" });
  await expect(toggle).toBeHidden();
  const lines = await page.locator("[data-psi-long-list] > div").first().evaluate((el) =>
    ["::before", "::after"].map((side) => {
      const css = getComputedStyle(el, side);
      return css.content !== "none" && css.display !== "none";
    }),
  );
  expect(lines).toEqual([false, false]);
});

test("a closed LongList prints its first item and how many more there are @interaction", async ({ page }) => {
  await open(page, "components-longlist--collapsed");
  await page.emulateMedia({ media: "print" });
  await expect(page.getByRole("button", { name: "Show 5 more" })).toBeVisible();
  await expect(page.getByRole("listitem")).toHaveCount(1);
});

test("on the screen the boxes still scroll @interaction", async ({ page }) => {
  await open(page, "components-scrollregion--own-height");
  const el = page.locator("[data-psi-scroll-region]");
  expect(await el.evaluate((e) => [e.getBoundingClientRect().height, getComputedStyle(e).overflowY])).toEqual([120, "auto"]);
});

/** The buttons after the content are the first thing a cut dialog loses. */
for (const [name, story] of [["dialog", "components-dialog--form-dialog"], ["drawer", "components-dialog--drawer-inline-end"]] as const) {
  test(`an open ${name} prints whole, down to its buttons @interaction`, async ({ page }) => {
    chromiumOnly(TOOL.pdf);
    await open(page, story);
    const dialog = page.locator("dialog");
    if (!(await dialog.evaluate((d: HTMLDialogElement) => d.open))) await page.getByRole("button").first().click();
    await expect(dialog).toBeVisible();
    await dialog.evaluate((d) => {
      const panel = d.firstElementChild!;
      const rows = document.createElement("div");
      rows.innerHTML = Array.from({ length: 200 }, (_, i) => `<p style="margin: 0; block-size: 20px">Line ${i + 1}</p>`).join("");
      panel.insertBefore(rows, panel.lastElementChild);
    });
    // 200 lines of 20px, and an A4 sheet has room for about 1,045px.
    expect(await sheets(page)).toBeGreaterThanOrEqual(4);
    await page.emulateMedia({ media: "print" });
    const cut = await dialog.evaluate((d) =>
      [d, d.firstElementChild!].map((e) => ({ hidden: e.scrollHeight - e.clientHeight, position: getComputedStyle(d).position })),
    );
    expect(await dialog.evaluate((d) => d.getBoundingClientRect().top)).toBeGreaterThanOrEqual(0);
    for (const c of cut) expect(c).toEqual({ hidden: 0, position: "absolute" });
  });
}

/* D200 — a table in its container, and a whole application. */
test("a TableContainer prints every row and no sticky header over them @interaction", async ({ page }) => {
  await open(page, "data-table--in-container");
  await page.emulateMedia({ media: "print" });
  const m = await page.locator("#storybook-root [role=region]").first().evaluate((c) => {
    const box = c.getBoundingClientRect();
    const rows = [...c.querySelectorAll("tbody tr")].map((r) => r.getBoundingClientRect());
    return {
      rows: rows.length,
      past: rows.filter((r) => r.bottom > box.bottom + 0.5).length,
      headTop: c.querySelector("thead")!.getBoundingClientRect().bottom <= rows[0].top + 0.5,
      head: getComputedStyle(c.querySelector("thead")!).position,
    };
  });
  expect(m).toEqual({ rows: 20, past: 0, headTop: true, head: "static" });
});

for (const [name, story] of [["open", "default"], ["closed, sliding", "sliding-closed"], ["sliding", "sliding"], ["in a frame theme", "frame-theme"]] as const) {
  test(`an AppShell prints its whole page, sidebar ${name} @interaction`, async ({ page }) => {
    chromiumOnly(TOOL.pdf);
    await open(page, `components-appshell--${story}`);
    await page.locator("main").evaluate((main) =>
      main.insertAdjacentHTML("beforeend", Array.from({ length: 200 }, (_, i) => `<p style="margin: 0; block-size: 20px">Line ${i + 1}</p>`).join("")));
    // 200 lines of 20px, and an A4 sheet has room for about 1,045px.
    expect(await sheets(page)).toBeGreaterThanOrEqual(4);
    await page.emulateMedia({ media: "print" });
    const m = await page.locator("main").evaluate((main) => {
      const last = main.lastElementChild!.getBoundingClientRect();
      const box = main.getBoundingClientRect();
      const sidebar = document.getElementById("sidebar")!;
      return { cut: main.scrollHeight - main.clientHeight, past: last.bottom > box.bottom + 0.5, sidebar: getComputedStyle(sidebar).display !== "none", wide: box.width > 600 };
    });
    expect(m).toEqual({ cut: 0, past: false, sidebar: story !== "sliding-closed", wide: true });
  });
}
