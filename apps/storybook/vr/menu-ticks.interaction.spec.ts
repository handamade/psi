import { test, expect } from "@playwright/test";
import type { Page } from "@playwright/test";

/** D193 — a menu that picks a value: the ticks, the keyboard and the labels. */

const open = async (page: Page) => {
  await page.goto("/iframe.html?id=components-menu--choices&globals=theme:light", { waitUntil: "networkidle" });
  await expect(page.getByRole("menu")).toBeVisible();
};

test("every label in the menu starts on one line, ticked or not @interaction", async ({ page }) => {
  await open(page);
  const starts = await page.getByRole("menu").evaluate((menu) => {
    const out: Record<string, number> = {};
    const walk = document.createTreeWalker(menu, NodeFilter.SHOW_TEXT);
    while (walk.nextNode()) {
      const text = walk.currentNode.textContent!.trim();
      if (!text) continue;
      const range = document.createRange();
      range.selectNodeContents(walk.currentNode);
      out[text] = Math.round(range.getBoundingClientRect().left * 10) / 10;
    }
    return out;
  });
  expect(Object.keys(starts)).toEqual(["Sort by", "Newest first", "Oldest first", "By price", "Show archived", "Reset the view"]);
  expect(new Set(Object.values(starts)).size, JSON.stringify(starts)).toBe(1);
});

test("choosing a value ticks it, closes the menu and gives the focus back @interaction", async ({ page }) => {
  await open(page);
  const menu = page.getByRole("menu");
  await expect(menu.getByRole("group", { name: "Sort by" })).toBeVisible();
  await expect(menu.getByRole("menuitemradio", { name: "Newest first" })).toBeChecked();
  await menu.getByRole("menuitemradio", { name: "Oldest first" }).click();
  await expect(menu).toBeHidden();
  const trigger = page.getByRole("button", { name: "View" });
  await expect(trigger).toBeFocused();

  await trigger.click();
  await expect(menu.getByRole("menuitemradio", { name: "Oldest first" })).toBeChecked();
  await expect(menu.getByRole("menuitemradio", { name: "Newest first" })).not.toBeChecked();
  await expect(menu.locator("svg")).toHaveCount(2);
});

test("the arrows pass through both kinds, and Enter turns a setting off @interaction", async ({ page }) => {
  await open(page);
  await page.keyboard.press("Escape");
  const trigger = page.getByRole("button", { name: "View" });
  await trigger.focus();
  await page.keyboard.press("ArrowDown");
  const menu = page.getByRole("menu");
  await expect(menu.getByRole("menuitemradio", { name: "Newest first" })).toBeFocused();
  for (const [role, name] of [["menuitemradio", "Oldest first"], ["menuitemradio", "By price"], ["menuitemcheckbox", "Show archived"], ["menuitem", "Reset the view"]] as const) {
    await page.keyboard.press("ArrowDown");
    await expect(menu.getByRole(role, { name })).toBeFocused();
  }
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("Enter");
  // The menu stays, for the next setting (D204).
  const setting = menu.getByRole("menuitemcheckbox", { name: "Show archived" });
  await expect(setting).not.toBeChecked();
  await expect(setting).toBeFocused();
  await setting.click();
  await expect(setting).toBeChecked();
  await expect(menu).toBeVisible();
});

test("a disabled value changes nothing and keeps the menu open @interaction", async ({ page }) => {
  await open(page);
  const price = page.getByRole("menuitemradio", { name: "By price" });
  await price.click({ force: true });
  await expect(page.getByRole("menu")).toBeVisible();
  await expect(price).not.toBeChecked();
});
