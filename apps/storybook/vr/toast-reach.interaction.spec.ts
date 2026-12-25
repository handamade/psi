import { test, expect } from "@playwright/test";
import type { Page } from "@playwright/test";

/** D207: every toast of a tall stack can be reached, and one key goes to the
 * stack. jsdom has no layout and no focus ring, so this measures them. */

const toasts = (page: Page) => page.locator("[data-psi-toast]");
const region = (page: Page) => page.locator("[data-psi-toast-region]");
const open = (page: Page) => page.goto("/iframe.html?id=feedback-toast--reach&globals=theme:light", { waitUntil: "networkidle" });
const press = (page: Page, name: string) =>
  page.evaluate((name) => [...document.querySelectorAll("button")].find((b) => b.textContent === name)!.click(), name);
const scrolls = (page: Page) => region(page).evaluate((el) => getComputedStyle(el).overflowY === "auto");
const still = (page: Page) => page.evaluate(() => Promise.allSettled(document.getAnimations().map((a) => a.finished)));

test("three toasts of many lines taller than the window can all be reached @interaction", async ({ page }) => {
  await page.setViewportSize({ width: 400, height: 560 });
  await open(page);
  for (let i = 0; i < 3; i++) await press(page, "Long");
  await expect(toasts(page)).toHaveCount(3);
  await still(page);
  // The newest is on the screen as it comes.
  await expect(toasts(page).last()).toBeInViewport({ ratio: 1 });
  for (const toast of await toasts(page).all()) {
    await toast.getByRole("button").focus();
    await expect(toast).toBeInViewport({ ratio: 1 });
  }
});

test("a stack scrolls only while it is taller than the window @interaction", async ({ page }) => {
  await page.setViewportSize({ width: 400, height: 900 });
  await open(page);
  await press(page, "Long");
  await press(page, "Long");
  // A scroller cuts the shadows, so one that fits is none.
  expect(await scrolls(page)).toBe(false);
  await page.setViewportSize({ width: 400, height: 490 });
  await expect.poll(() => scrolls(page)).toBe(true);
  // Still too low for it, by less than its padding, which WebKit leaves out of a scroller's scrollHeight (D218).
  await page.setViewportSize({ width: 400, height: 495 });
  await still(page);
  await page.evaluate(() => new Promise((done) => setTimeout(done, 200)));
  expect(await scrolls(page)).toBe(true);
  await toasts(page).first().getByRole("button").click();
  await expect(toasts(page)).toHaveCount(1);
  await expect.poll(() => scrolls(page)).toBe(false);
});

test("F8 goes to the stack with a ring, Tab goes to its first button, and nothing happens without a toast @interaction", async ({ page }) => {
  await open(page);
  await page.getByRole("checkbox").focus();
  await page.keyboard.press("F8");
  await expect(page.getByRole("checkbox")).toBeFocused();
  await press(page, "Short");
  await page.keyboard.press("F8");
  await expect(region(page)).toBeFocused();
  expect(await region(page).evaluate((el) => getComputedStyle(el).outlineStyle)).toBe("solid");
  await page.keyboard.press("Tab");
  await expect(toasts(page).getByRole("button")).toBeFocused();
  // The last toast gone, focus is back where it was.
  await page.keyboard.press("Enter");
  await expect(page.getByRole("checkbox")).toBeFocused();
});

test("F8 goes to the stack from the calendar of a DatePicker, which stays open and gets focus back @interaction", async ({ page }) => {
  await open(page);
  await press(page, "Short");
  const calendar = page.locator("[data-psi-popover]");
  const day = page.locator('[data-date="2026-12-24"]');
  await page.locator("[data-psi-date-open]").click();
  await expect(day).toBeFocused();
  await page.keyboard.press("F8");
  await expect(region(page)).toBeFocused();
  await expect(calendar).toBeVisible();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  await expect(toasts(page)).toHaveCount(0);
  await expect(day).toBeFocused();
  await expect(calendar).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(calendar).toBeHidden();
  await expect(page.locator("[data-psi-date-open]")).toBeFocused();
});

test("F8 does nothing in a text field @interaction", async ({ page }) => {
  await open(page);
  await press(page, "Short");
  await page.getByRole("textbox", { name: "Note" }).focus();
  await page.keyboard.press("F8");
  await expect(page.getByRole("textbox", { name: "Note" })).toBeFocused();
});

test("F8 does nothing under a modal that makes the stack inert, and leaves the key to it @interaction", async ({ page }) => {
  await open(page);
  await press(page, "Short");
  const prevented = await page.evaluate(() => {
    document.body.insertAdjacentHTML("beforeend", '<dialog id="theirs"><button>OK</button></dialog>');
    (document.getElementById("theirs") as HTMLDialogElement).showModal();
    return !document.activeElement!.dispatchEvent(new KeyboardEvent("keydown", { key: "F8", bubbles: true, cancelable: true }));
  });
  expect(prevented).toBe(false);
  expect(await page.evaluate(() => document.activeElement?.textContent)).toBe("OK");
});
