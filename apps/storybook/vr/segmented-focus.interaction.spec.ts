import { test, expect } from "@playwright/test";

/** D170: a collapsed SegmentedControl whose labels change measures them again.
 * The Select used to be unmounted for that, and focus fell to <body>. No
 * screenshots. */

test.beforeEach(async ({ page }) => {
  await page.goto("/iframe.html?id=components-segmentedcontrol--labels-change&globals=theme:light", { waitUntil: "networkidle" });
});

test("the Select keeps focus when its labels change and still do not fit @interaction", async ({ page }) => {
  const select = page.getByRole("combobox", { name: "Status" });
  await select.focus();
  await select.selectOption("closed");
  await expect(select.locator("option:checked")).toHaveText("Closed issues 2");
  await expect(select).toBeFocused();
});

test("focus moves to the selected segment when the new labels fit @interaction", async ({ page }) => {
  const select = page.getByRole("combobox", { name: "Weekdays" });
  await select.focus();
  await select.selectOption("short");
  await expect(page.getByRole("radiogroup", { name: "Weekdays" })).toBeVisible();
  await expect(select).toHaveCount(0);
  await expect(page.getByRole("radio", { name: "Short" })).toBeFocused();
});
