import { test, expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import { notIn } from "./engines.ts";

/** D220 — the keys of a wall of tiles: by where the buttons are on the screen, which
 * jsdom does not know. */

const open = (page: Page) => page.goto("/iframe.html?id=components-grid--keys&globals=theme:light", { waitUntil: "networkidle" });
const press = async (page: Page, ...keys: string[]) => {
  for (const key of keys) await page.keyboard.press(key);
};
const label = (page: Page) => page.evaluate(() => document.activeElement!.getAttribute("aria-label"));

test("the arrows go to the button seen that way, in as many columns as fit @interaction", async ({ page }) => {
  await open(page);
  await page.getByLabel("Sell EUR/USD").focus();
  await press(page, "ArrowRight", "ArrowRight");
  expect(await label(page)).toBe("Sell GBP/USD");
  // 1000px wide: four tiles to a row.
  await press(page, "ArrowDown");
  expect(await label(page)).toBe("Sell USD/CAD");
  await press(page, "End");
  expect(await label(page)).toBe("Buy EUR/GBP");
  await press(page, "ArrowUp", "Home");
  expect(await label(page)).toBe("Sell EUR/USD");
  await page.setViewportSize({ width: 520, height: 500 });
  await press(page, "ArrowRight", "ArrowRight", "ArrowDown");
  expect(await label(page)).toBe("Sell USD/CHF");
  await press(page, "Control+End");
  expect(await label(page)).toBe("Buy EUR/GBP");
  await expect(page.getByLabel("Buy EUR/GBP")).toBeInViewport({ ratio: 1 });
});

test("Tab stops once for all the prices, and once at each amount @interaction", async ({ page }) => {
  await open(page);
  const stops = () => page.locator("[role=group]").evaluate((el) => [...el.querySelectorAll<HTMLElement>("button, input")].filter((c) => c.tabIndex >= 0).map((c) => c.getAttribute("aria-label")));
  expect((await stops()).filter((s) => !s!.startsWith("Amount"))).toEqual(["Sell EUR/USD"]);
  await page.getByLabel("Before").focus();
  await press(page, "Tab");
  expect(await label(page)).toBe("Amount in EUR/USD");
  await page.getByLabel("Buy USD/JPY").click();
  await page.getByLabel("Buy USD/JPY").focus();
  await press(page, "ArrowLeft");
  expect((await stops()).filter((s) => !s!.startsWith("Amount"))).toEqual(["Sell USD/JPY"]);
});

test("Tab goes from an amount to a price of the same tile, and back @interaction", async ({ page }) => {
  notIn(["webkit"], "Tab passes buttons by in Safari, until a person turns it on");
  await open(page);
  await page.getByLabel("Amount in GBP/USD").click();
  await press(page, "Tab");
  expect(await label(page)).toBe("Sell GBP/USD");
  await press(page, "ArrowRight", "Shift+Tab");
  expect(await label(page)).toBe("Amount in GBP/USD");
  await press(page, "Tab");
  expect(await label(page)).toBe("Buy GBP/USD");
  await press(page, "Tab");
  expect(await label(page)).toBe("Amount in USD/JPY");
  await press(page, "Tab");
  expect(await label(page)).toBe("Sell USD/JPY");
});

test("a tile that goes leaves the focus on the group, and the next arrow goes on from its place @interaction", async ({ page }) => {
  await open(page);
  await page.getByRole("button", { name: "Take GBP/USD away" }).click();
  await page.getByLabel("Buy GBP/USD").focus();
  await expect(page.getByRole("group", { name: "Prices" })).toBeFocused();
  await press(page, "ArrowRight");
  expect(await label(page)).toBe("Sell USD/JPY".replace("Sell", "Buy"));
});
