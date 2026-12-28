import { test, expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import { settled } from "./settled";

/** D169 — the table toolbar's focus, announcements and layout, in a browser.
 *
 * jsdom has no layout and no popover, so what the unit tests cannot show is
 * measured here: where focus goes when a tag, a menu or a move button takes it
 * away, and where the actions sit after they
 * wrap. No screenshots. */

const story = (id: string) => `/iframe.html?id=${id}&globals=theme:light`;
const TOOLBAR = "patterns-presets--table-toolbar";

async function open(page: Page, id: string) {
  // A box or a colour read while the dialog fades in is a frame, not a result.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(story(id), { waitUntil: "networkidle" });
}
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
/** The dismiss button of the tag that reads `label`. */
const dismiss = (page: Page, label: string) =>
  page.locator("[data-psi-tag]", { hasText: label }).getByRole("button");

test("removing the last tag moves focus to the table's container @interaction", async ({ page }) => {
  await open(page, TOOLBAR);
  await dismiss(page, "Status").focus();
  await page.keyboard.press("Enter");
  // Tag's own move: the next tag.
  await expect(dismiss(page, "Currency")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(dismiss(page, "Created")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("region", { name: "Payments" })).toBeFocused();
  await expect(page.getByRole("group", { name: "Active filters" })).toHaveCount(0);
  await expect(button(page, "Export")).toBeVisible();
});

test("removing the last tag in the row while others stay keeps focus on a tag @interaction", async ({ page }) => {
  await open(page, TOOLBAR);
  await dismiss(page, "Created").focus();
  await page.keyboard.press("Enter");
  await expect(dismiss(page, "Currency")).toBeFocused();
});

test("Clear all moves focus to the table's container and the result is spoken once the rows are in @interaction", async ({ page }) => {
  await open(page, TOOLBAR);
  await button(page, "Clear all").focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("region", { name: "Payments" })).toBeFocused();
  await expect(page.getByText("Filters cleared. 42 results")).toBeAttached();
});

test("focus is on Export while the file is made and after @interaction", async ({ page }) => {
  await open(page, TOOLBAR);
  await button(page, "Export").focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("menuitem", { name: "CSV" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(button(page, "Export")).toBeDisabled();
  await expect(button(page, "Export")).toHaveAccessibleDescription("In progress");
  await expect(button(page, "Export")).toBeFocused();
  await expect(button(page, "Export")).toBeEnabled();
  await expect(button(page, "Export")).toBeFocused();
});

test("focus is on Export when the file is there at once, by key and by pointer @interaction", async ({ page }) => {
  await open(page, TOOLBAR);
  const item = page.getByRole("menuitem", { name: "XLSX" });
  await button(page, "Export").focus();
  await page.keyboard.press("Enter");
  await page.keyboard.press("ArrowDown");
  await expect(item).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(item).toBeHidden();
  await expect(button(page, "Export")).toBeFocused();
  await button(page, "Export").click();
  await item.click();
  await expect(item).toBeHidden();
  await expect(button(page, "Export")).toBeFocused();
});

test("a person who moved on while the file was made keeps their place @interaction", async ({ page }) => {
  await open(page, TOOLBAR);
  await button(page, "Export").click();
  await page.getByRole("menuitem", { name: "CSV" }).click();
  await button(page, "Columns").focus();
  await expect(button(page, "Export")).toBeEnabled();
  await expect(button(page, "Columns")).toBeFocused();
});

test("a refused export is shown under the row, and Dismiss gives focus back @interaction", async ({ page }) => {
  await open(page, TOOLBAR);
  await button(page, "Export").click();
  await page.getByRole("menuitem", { name: "PDF" }).click();
  const alert = page.getByRole("alert").filter({ hasText: "Too many rows to export" });
  await expect(alert).toBeVisible();
  const row = await button(page, "Export").boundingBox();
  const at = await alert.boundingBox();
  expect(at!.y).toBeGreaterThanOrEqual(row!.y + row!.height);
  await button(page, "Dismiss").click();
  await expect(alert).toHaveCount(0);
  await expect(button(page, "Export")).toBeFocused();
});

test("a move keeps focus on its row, and at an edge gives it to the other button @interaction", async ({ page }) => {
  await open(page, TOOLBAR);
  await button(page, "Columns").click();
  await button(page, "Move Status up").focus();
  await page.keyboard.press("Enter");
  await expect(button(page, "Move Status up")).toBeFocused();
  await expect(page.getByRole("status").filter({ hasText: "Status, 2 of 5" })).toBeAttached();
  await page.keyboard.press("Enter");
  // First now: "up" is disabled, so the row's other button has focus.
  await expect(button(page, "Move Status up")).toBeDisabled();
  await expect(button(page, "Move Status down")).toBeFocused();
  for (let i = 0; i < 4; i++) await page.keyboard.press("Enter");
  await expect(button(page, "Move Status down")).toBeDisabled();
  await expect(button(page, "Move Status up")).toBeFocused();
  await expect(page.getByRole("status").filter({ hasText: "Status, 5 of 5" })).toBeAttached();
});

test("the table follows an applied layout, and Default brings the first one back @interaction", async ({ page }) => {
  await open(page, TOOLBAR);
  const headers = page.getByRole("columnheader");
  await button(page, "Columns").click();
  await button(page, "Move Status up").click();
  await page.getByRole("dialog").getByText("Currency", { exact: true }).click();
  await expect(page.getByRole("checkbox", { name: "Show Currency" })).not.toBeChecked();
  await button(page, "Apply").click();
  await expect(headers).toHaveText(["Date", "Status", "Payee", "Amount"]);
  await expect(button(page, "Columns")).toBeFocused();
  await button(page, "Columns").click();
  await button(page, "Default").click();
  await button(page, "Apply").click();
  await expect(headers).toHaveText(["Date", "Payee", "Status", "Currency", "Amount"]);
});

for (const [name, id, rtl] of [
  ["left to right", "patterns-table-toolbar--narrow", false],
  ["right to left", "patterns-table-toolbar--narrow-right-to-left", true],
] as const) {
  test(`the actions stay at the end of their line after they wrap, ${name} @interaction`, async ({ page }) => {
    await open(page, id);
    const table = (await page.getByRole("region", { name: "Payments" }).boundingBox())!;
    const tags = (await page.getByRole("group", { name: "Active filters" }).boundingBox())!;
    const columns = (await button(page, "Columns").boundingBox())!;
    const exportButton = (await button(page, "Export").boundingBox())!;
    expect(columns.y, "the actions wrapped").toBeGreaterThanOrEqual(tags.y + tags.height);
    expect(exportButton.y).toBe(columns.y);
    if (rtl) expect(columns.x).toBeCloseTo(table.x, 0);
    else expect(columns.x + columns.width).toBeCloseTo(table.x + table.width, 0);
  });
}

for (const id of [TOOLBAR, "patterns-table-toolbar--narrow", "patterns-table-toolbar--narrow-right-to-left"]) {
  test(`the open export menu stays inside the window: ${id} @interaction`, async ({ page }) => {
    await page.setViewportSize({ width: 460, height: 800 });
    await open(page, id);
    await button(page, "Export").click();
    await settled(page);
    const menu = (await page.getByRole("menu").boundingBox())!;
    expect(menu.x).toBeGreaterThanOrEqual(0);
    expect(menu.x + menu.width).toBeLessThanOrEqual(460);
  });
}

test("compact takes every button in the row, and in the dialog, to 24 @interaction", async ({ page }) => {
  await open(page, "patterns-table-toolbar--compact");
  // Layout height: the dialog scales in, and a bounding box would include that.
  const height = (name: string) => button(page, name).evaluate((el) => (el as HTMLElement).offsetHeight);
  for (const name of ["Clear all", "Export", "Columns"]) {
    expect(await height(name), name).toBe(24);
  }
  await button(page, "Columns").click();
  for (const name of ["Move Payee up", "Move Payee down", "Default", "Cancel", "Apply"]) {
    expect(await height(name), name).toBe(24);
  }
});

const runAxe = async (page: Page) => {
  // axe-core ships in the repo root's node_modules; addScriptTag resolves from cwd.
  await page.addScriptTag({ path: "node_modules/axe-core/axe.min.js" });
  return page.evaluate(async () => {
    // @ts-expect-error injected global
    const results = await axe.run("#storybook-root", { resultTypes: ["violations"] });
    return results.violations.map((v: { id: string; nodes: { html: string }[] }) => `${v.id}: ${v.nodes[0].html}`);
  });
};

for (const id of ["active-filters", "export-menu", "column-settings", "table-toolbar"]) {
  test(`axe finds nothing in ${id} @interaction`, async ({ page }) => {
    await open(page, `patterns-presets--${id}`);
    expect(await runAxe(page)).toEqual([]);
  });
}

test("axe finds nothing with the menu, the refusal or the dialog open @interaction", async ({ page }) => {
  await open(page, TOOLBAR);
  await button(page, "Export").click();
  await expect(page.getByRole("menu")).toBeVisible();
  expect(await runAxe(page), "menu").toEqual([]);
  await page.getByRole("menuitem", { name: "PDF" }).click();
  await expect(button(page, "Dismiss")).toBeVisible();
  expect(await runAxe(page), "refusal").toEqual([]);
  await button(page, "Columns").click();
  await expect(page.getByRole("dialog")).toBeVisible();
  expect(await runAxe(page), "dialog").toEqual([]);
});
