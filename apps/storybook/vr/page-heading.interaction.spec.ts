import { test, expect } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";

/** D218: where a PageHeading's actions stand (D182), in every browser. */

const box = async (l: Locator) => {
  const b = (await l.boundingBox())!;
  return { ...b, right: b.x + b.width, bottom: b.y + b.height, middle: b.y + b.height / 2 };
};
const parts = async (page: Page, id: string, width: number) => {
  await page.setViewportSize({ width, height: 600 });
  await page.goto(`/iframe.html?id=components-pageheading--${id}&globals=theme:light`, { waitUntil: "networkidle" });
  const heading = page.getByRole("heading", { level: 1 }).first();
  const row = heading.locator("..");
  return { row: await box(row), heading: await box(heading), actions: await box(row.locator(":scope > :last-child")) };
};

test("with room, a heading's actions are on its line, at the end @interaction", async ({ page }) => {
  const { row, heading, actions } = await parts(page, "with-actions", 1000);
  expect(actions.middle).toBeCloseTo(heading.middle, 0);
  expect(actions.right).toBeCloseTo(row.right, 0);
  expect(actions.x).toBeGreaterThan(heading.right);
});

test("without room they take the next line, at its start, and nothing is wider than the page @interaction", async ({ page }) => {
  const { row, heading, actions } = await parts(page, "with-actions", 320);
  expect(actions.y).toBeGreaterThanOrEqual(heading.bottom);
  expect(actions.x).toBeCloseTo(row.x, 0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
});
