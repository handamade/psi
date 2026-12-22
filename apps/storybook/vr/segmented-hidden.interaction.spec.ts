import { test, expect } from "@playwright/test";

/** D182: `hidden` on a SegmentedControl. A display rule of ours would beat the
 * browser's own, which jsdom cannot show. No screenshots. */

test("a hidden control takes no space, in every form, and measures itself when shown @interaction", async ({ page }) => {
  await page.goto("/iframe.html?id=components-segmentedcontrol--hidden&globals=theme:light", { waitUntil: "networkidle" });
  const heights = () =>
    Promise.all(["truncate", "fits", "collapses"].map((id) => page.getByTestId(id).evaluate((el) => el.getBoundingClientRect().height)));

  expect(await heights()).toEqual([0, 0, 0]);
  await page.getByRole("button", { name: "Show" }).click();
  await expect(page.getByRole("combobox", { name: "Collapses" })).toBeVisible();
  await expect(page.getByRole("radiogroup", { name: "Fits" })).toBeVisible();
  await expect(page.getByRole("radiogroup", { name: "Truncates" })).toBeVisible();
  expect(Math.min(...(await heights()))).toBeGreaterThanOrEqual(32);

  await page.getByRole("button", { name: "Hide" }).click();
  await expect.poll(heights).toEqual([0, 0, 0]);
});
