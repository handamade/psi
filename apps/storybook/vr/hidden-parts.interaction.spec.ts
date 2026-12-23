import { test, expect } from "@playwright/test";
import type { Page } from "@playwright/test";

/** D192 — a hidden part stays hidden when an app's own CSS sets `display`.
 * Psi's rules are in a cascade layer, so any unlayered rule beats a plain
 * `display: none`. Only a browser has layers. */

const story = (id: string) => `/iframe.html?id=${id}&globals=theme:light`;
/** What an app might write: unlayered, and on every element. */
const appSetsDisplay = (page: Page) => page.addStyleTag({ content: "body * { display: flex; }" });

/** Those of the parts that draw a box all the same. */
const shown = (page: Page, parts: string) =>
  page
    .locator(parts)
    .evaluateAll((els) => els.filter((el) => getComputedStyle(el).display !== "none").map((el) => el.outerHTML.slice(0, 120)));

const MODES = "components-appshell-sidebar-modes--";
for (const [name, id, hidden] of [
  ["AppShell, a closed sidebar", "components-appshell--sidebar-closed", "#sidebar[hidden]"],
  ["NavGroup, a closed group", "components-navtree--collapsed", "nav ul ul[hidden]"],
  ["Split, a collapsed pane", "components-split--collapsed", "[data-psi-split-pane][hidden]"],
  ["TabPanel, a tab not selected", "components-tabs--horizontal", "[role=tabpanel][hidden]"],
  ["Combobox, its list with nothing in it", "components-combobox--open-no-options", "[role=listbox][hidden]"],
  ["Combobox, its closed popup", "components-combobox--default", "[data-psi-combobox-popup]"],
  ["Menu, closed", "components-menu--switching-between-menus", "[role=menu]:not(:popover-open)"],
  ["Dialog, closed", "components-dialog--closing-harness", "dialog:not([open])"],
  ["SegmentedControl, hidden", "components-segmentedcontrol--hidden", "#storybook-root [hidden]"],
  ["Pagination, its form for a phone", "components-pagination--seven-pages", '[data-only="compact"]'],
  ["TabList, the arrow of one that fits", "components-tabs--horizontal", "[data-psi-tablist-arrow]"],
  ["FileTrigger, its file input", "components-filetrigger--default", "input[type=file][hidden]"],
  ["NumberInput, the name of its unit", "components-numberinput--all-sizes", "span[hidden]"],
] as const) {
  test(`${name} @interaction`, async ({ page }) => {
    await page.goto(story(id), { waitUntil: "networkidle" });
    expect(await page.locator(hidden).count(), "the story has the part").toBeGreaterThan(0);
    await appSetsDisplay(page);
    expect(await shown(page, hidden)).toEqual([]);
  });
}

test("AppShell: the entries of a group in the rail, and the scrim in a wide window @interaction", async ({ page }) => {
  await page.goto(story(`${MODES}rail`), { waitUntil: "networkidle" });
  await appSetsDisplay(page);
  // Without the attribute, which hides it too: a list the app wrote has none.
  const entries = page.locator("#sidebar nav ul ul").first();
  await entries.evaluate((el) => el.removeAttribute("hidden"));
  expect(await entries.evaluate((el) => getComputedStyle(el).display)).toBe("none");
  await page.goto(story(`${MODES}overlay`), { waitUntil: "networkidle" });
  await appSetsDisplay(page);
  expect(await page.locator("[data-psi-app-shell] > button").evaluate((el) => getComputedStyle(el).display)).toBe("none");
});

test("AppShell: the sidebar on a phone's first paint @interaction", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 700 });
  await page.goto(story(`${MODES}first-paint`), { waitUntil: "networkidle" });
  await appSetsDisplay(page);
  await expect(page.locator("#sidebar")).toBeHidden();
});
