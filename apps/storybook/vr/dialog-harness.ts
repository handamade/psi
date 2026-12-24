import { expect } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";

/** D201: opens Components/Dialog's ScrollHarness with the given story args. */
export async function openHarness(page: Page, args: Record<string, string | number | boolean> = {}): Promise<Locator> {
  await gotoHarness(page, args);
  await open(page);
  return page.locator("dialog").first();
}

export async function gotoHarness(page: Page, args: Record<string, string | number | boolean> = {}) {
  // Storybook writes a boolean as !true.
  const query = Object.entries(args)
    .map(([key, value]) => `${key}:${typeof value === "boolean" ? `!${value}` : value}`)
    .join(";");
  await page.goto(`/iframe.html?id=components-dialog--scroll-harness&globals=theme:light&args=${query}`, {
    waitUntil: "networkidle",
  });
}

export async function open(page: Page) {
  await page.getByRole("button", { name: "Open", exact: true }).focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("dialog").first()).toHaveJSProperty("open", true);
  await page.locator("dialog").first().evaluate((d) => Promise.all(d.getAnimations().map((a) => a.finished)));
}

/** The box that scrolls: the parent of the content. */
export const bodyOf = (dialog: Locator) => dialog.locator(":scope > div > [class*=frame] > [class*=body]").first();

export const focused = (page: Page) =>
  page.evaluate(() => {
    const el = document.activeElement;
    if (!el || el === document.body) return "BODY";
    return `${el.getAttribute("role") ?? el.tagName.toLowerCase()}:${el.getAttribute("aria-label") ?? el.textContent!.trim().slice(0, 20)}`;
  });

/** A frame for ResizeObserver and one for React. */
export const settle = (page: Page) =>
  page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 20)))));
