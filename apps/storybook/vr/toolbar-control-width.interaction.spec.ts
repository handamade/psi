import { test, expect } from "@playwright/test";
import type { Page } from "@playwright/test";

/** D135 — `--psi-toolbar-control-width` reaches a control inside a Field that is a direct Toolbar child, as it
 * reaches a bare one, unless that Field sets its own `controlWidth` (D125). jsdom does no layout, so the widths
 * are measured here, in Chromium. Before D135 filter-form's measured about 172 and 80 where filter-toolbar's measured
 * 200. A Field's controlWidth is excluded by name in the rule; field-control-width.interaction.spec.ts measures it. */

const story = (id: string) => `/iframe.html?id=${id}&globals=theme:light`;

const widths = (page: Page, selector: string): Promise<number[]> =>
  page.locator(selector).evaluateAll((els) => els.map((el) => el.getBoundingClientRect().width));

const TOKEN = 200;

test("filter-toolbar's bare controls take the toolbar width @interaction", async ({ page }) => {
  await page.goto(story("patterns-presets--filter-toolbar"), { waitUntil: "networkidle" });
  const ws = await widths(page, "#storybook-root :is(input, select)");
  expect(ws.length).toBeGreaterThanOrEqual(2);
  for (const w of ws) expect(w).toBeCloseTo(TOKEN, 0);
});

test("filter-form's controls inside Fields take the toolbar width @interaction", async ({ page }) => {
  await page.goto(story("patterns-presets--filter-form"), { waitUntil: "networkidle" });
  const ws = await widths(page, "#storybook-root [data-psi-field] > :is(input, select)");
  expect(ws.length).toBe(2);
  for (const w of ws) expect(w).toBeCloseTo(TOKEN, 0);
});

// D203: two dates and their button take half as much again, beside their quick choices too (D210).
test("date-range-filter's picker takes one and a half times the toolbar width @interaction", async ({ page }) => {
  await page.goto(story("patterns-presets--date-range-filter"), { waitUntil: "networkidle" });
  expect(await widths(page, "#storybook-root [data-psi-field] [data-psi-date-range-picker]")).toEqual([1.5 * TOKEN]);
});

// The pager presets give their page-size Select 80px (D181). A side-labelled Field is a label-and-value pair
// ("Rows per page", D115), so the Select must not grow to the toolbar's token.
for (const id of ["table-pagination", "cursor-pagination"]) {
  test(`${id}'s side-labelled page-size Select is 80px wide @interaction`, async ({ page }) => {
    await page.goto(story(`patterns-presets--${id}`), { waitUntil: "networkidle" });
    const ws = await widths(page, "#storybook-root [data-psi-field][data-label-position=start] > select");
    expect(ws.length).toBe(1);
    expect(ws[0]).toBe(80);
  });
}
