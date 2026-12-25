import { test, expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import { notIn } from "./engines";

/** D190: which toasts leave by themselves, what holds the timers, and what a
 * burst leaves on screen. jsdom moves no pointer, gives no focus on a click and
 * has no `:focus-visible` to speak of. No screenshots, so it passes on macOS as
 * well as CI. The page's clock runs only when a test says so. */

const TOAST = "[data-psi-toast]";
const toasts = (page: Page) => page.locator(TOAST);

async function open(page: Page) {
  await page.clock.install();
  await page.goto("/iframe.html?id=feedback-toast--timers&globals=theme:light", { waitUntil: "networkidle" });
  await page.clock.pauseAt(Date.now() + 60_000);
}
const press = (page: Page, name: string) => page.getByRole("button", { name, exact: true }).click();
/** Presses a button without moving the pointer or the focus. */
const pressFromScript = (page: Page, name: string) =>
  page.evaluate((name) => [...document.querySelectorAll("button")].find((b) => b.textContent === name)!.click(), name);
const awayFromToasts = (page: Page) => page.mouse.move(400, 400);
/** Long enough for any timer that runs. */
const wait = (page: Page) => page.clock.runFor(30_000);

test("a plain toast leaves; an error and a toast with an action stay, each with a dismiss button @interaction", async ({ page }) => {
  await open(page);
  await press(page, "Save");
  await press(page, "Cancel order");
  await press(page, "Fail");
  await expect(toasts(page)).toHaveCount(3);
  await wait(page);
  await expect(toasts(page)).toHaveCount(2);
  for (const text of ["Order cancelled.", "Order 7 was rejected."]) {
    const toast = toasts(page).filter({ hasText: text });
    await toast.getByRole("button", { name: "Dismiss notification" }).click();
    await expect(toast).toHaveCount(0);
  }
});

test("a mouse click on a toast's text holds the timers only while the pointer is there @interaction", async ({ page }) => {
  await open(page);
  await press(page, "Save");
  await toasts(page).getByText("Draft saved.").click();
  await wait(page);
  await expect(toasts(page)).toHaveCount(1);

  await awayFromToasts(page);
  await wait(page);
  await expect(toasts(page)).toHaveCount(0);
});

test.describe("by touch", () => {
  test.use({ hasTouch: true });
  test("a tap on a toast's text does not hold the timers @interaction", async ({ page }) => {
    // The finger lifts before the browser moves focus, so nothing leaves after it.
    await open(page);
    await press(page, "Save");
    await toasts(page).getByText("Draft saved.").tap();
    await wait(page);
    await expect(toasts(page)).toHaveCount(0);
  });
});

test("a click on a button in a toast holds the timers only while the pointer is there @interaction", async ({ page }) => {
  await open(page);
  await press(page, "Save");
  const dismiss = toasts(page).getByRole("button");
  // Pressed, then let go elsewhere: focused, not dismissed.
  await dismiss.hover();
  await page.mouse.down();
  await expect(dismiss).toBeFocused();
  await awayFromToasts(page);
  await page.mouse.up();
  await wait(page);
  await expect(toasts(page)).toHaveCount(0);
});

test("the pointer leaving does not start the timers while the keyboard is in the stack @interaction", async ({ page }) => {
  await open(page);
  await page.getByRole("button", { name: "Fail 20 times" }).focus();
  await pressFromScript(page, "Save");
  await page.keyboard.press("Tab");
  await expect(toasts(page).getByRole("button")).toBeFocused();
  await toasts(page).hover();
  await awayFromToasts(page);
  await wait(page);
  await expect(toasts(page)).toHaveCount(1);

  await page.keyboard.press("Shift+Tab");
  await wait(page);
  await expect(toasts(page)).toHaveCount(0);
});

test("the keyboard leaving does not start the timers while the pointer is there @interaction", async ({ page }) => {
  await open(page);
  await page.getByRole("button", { name: "Fail 20 times" }).focus();
  await pressFromScript(page, "Save");
  await toasts(page).hover();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Shift+Tab");
  await wait(page);
  await expect(toasts(page)).toHaveCount(1);
  await awayFromToasts(page);
  await wait(page);
  await expect(toasts(page)).toHaveCount(0);
});

test("a key pressed after a click in the stack holds the timers @interaction", async ({ page }) => {
  await open(page);
  await press(page, "Save");
  await toasts(page).getByText("Draft saved.").click();
  await page.keyboard.press("Tab"); // from the region to the dismiss button
  await expect(toasts(page).getByRole("button")).toBeFocused();
  await awayFromToasts(page);
  await wait(page);
  await expect(toasts(page)).toHaveCount(1);
});

test("a toast removed from under the pointer leaves no pause behind @interaction", async ({ page }) => {
  await open(page);
  await press(page, "Save");
  await toasts(page).getByRole("button").click();
  await expect(toasts(page)).toHaveCount(0);
  // The pointer has not moved: it is over the page now.
  await pressFromScript(page, "Save");
  await expect(toasts(page)).toHaveCount(1);
  await awayFromToasts(page);
  await wait(page);
  await expect(toasts(page)).toHaveCount(0);
});

test("a toast removed while the keyboard is in it leaves no pause behind @interaction", async ({ page }) => {
  await open(page);
  await page.getByRole("button", { name: "Fail 20 times" }).focus();
  await pressFromScript(page, "Save");
  await page.keyboard.press("Tab");
  await expect(toasts(page).getByRole("button")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(toasts(page)).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Fail 20 times" })).toBeFocused();
  await pressFromScript(page, "Save");
  await expect(toasts(page)).toHaveCount(1);
  await wait(page);
  await expect(toasts(page)).toHaveCount(0);
});

test("in a low window three toasts that stay can all be reached @interaction", async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 160 });
  await open(page);
  for (let i = 0; i < 3; i++) await pressFromScript(page, "Fail");
  for (const toast of await toasts(page).all()) {
    await toast.getByRole("button").focus();
    await expect(toast).toBeInViewport({ ratio: 1 });
  }
});

test("a burst pushes out the toasts that would leave anyway, and never the error @interaction", async ({ page }) => {
  await open(page);
  await press(page, "Burst");
  await expect(toasts(page)).toHaveCount(3);
  await expect(toasts(page).filter({ hasText: "Order 5 was rejected." })).toBeVisible();
  await expect(toasts(page).filter({ hasText: "Order 20 filled." })).toBeVisible();
  await wait(page);
  await expect(toasts(page)).toHaveText(/Order 5 was rejected\./);
});

test("a burst under one key is one toast, whose timer starts with the last @interaction", async ({ page }) => {
  await open(page);
  await press(page, "Merged burst");
  await expect(toasts(page)).toHaveText(/20 of 20 orders filled\./);
  const first = await toasts(page).elementHandle();
  await page.clock.runFor(4000);
  await press(page, "Merged burst");
  await page.clock.runFor(4000);
  await expect(toasts(page)).toHaveCount(1);
  expect(await toasts(page).evaluate((el, was) => el === was, first)).toBe(true);
  await page.clock.runFor(1500);
  await expect(toasts(page)).toHaveCount(0);
});

test("errors past the limit all show, and a wheel over one reaches the rest @interaction", async ({ page }) => {
  notIn(["webkit"], "WebKit on Linux scrolls no box that has `pointer-events: none`, as the region has; on a Mac it does");
  await open(page);
  await press(page, "Fail 20 times");
  await expect(toasts(page)).toHaveCount(20);
  const inWindow = () =>
    toasts(page).evaluateAll(
      (els) => els.filter((el) => el.getBoundingClientRect().top >= 0 && el.getBoundingClientRect().bottom <= innerHeight).length,
    );
  expect(await inWindow()).toBeLessThan(20);

  // By wheel, over a toast.
  const last = toasts(page).first(); // the oldest is at the bottom
  await expect(last).not.toBeInViewport();
  await page.mouse.move(900, 400);
  // As often as it takes: WebKit makes one turn of several quick ones.
  await expect(async () => {
    await page.mouse.wheel(0, 600);
    await expect(last).toBeInViewport({ ratio: 1, timeout: 250 });
  }).toPass({ timeout: 10_000 });
});

test("errors past the limit can all be reached by keyboard: focus brings each into view @interaction", async ({ page }) => {
  await open(page);
  await press(page, "Fail 20 times");
  await expect(toasts(page)).toHaveCount(20);
  await toasts(page).first().getByRole("button").focus();
  await expect(toasts(page).first()).toBeInViewport({ ratio: 1 });
  await toasts(page).last().getByRole("button").focus();
  await expect(toasts(page).last()).toBeInViewport({ ratio: 1 });
});

test("three errors and three toasts with an action make a stack that scrolls @interaction", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 500 });
  await open(page);
  for (let i = 0; i < 3; i++) {
    await pressFromScript(page, "Fail");
    await pressFromScript(page, "Cancel order");
  }
  await expect(toasts(page)).toHaveCount(6);
  for (const toast of await toasts(page).all()) {
    await toast.getByRole("button", { name: "Dismiss notification" }).focus();
    await expect(toast).toBeInViewport({ ratio: 1 });
  }
});

test("a new toast in a stack taller than the window is brought into view, unless someone is in the stack @interaction", async ({ page }) => {
  await open(page);
  for (let i = 0; i < 16; i++) await pressFromScript(page, "Cancel order");
  await pressFromScript(page, "Fail");
  const error = toasts(page).filter({ hasText: "Order 7 was rejected." });
  await expect(error).toBeInViewport({ ratio: 1 });

  await toasts(page).first().getByRole("button", { name: "Dismiss notification" }).focus();
  await page.keyboard.press("Shift");
  await pressFromScript(page, "Save");
  await pressFromScript(page, "Fail");
  await expect(error).toHaveCount(2);
  await expect(toasts(page).filter({ has: page.locator(":focus") })).toBeInViewport({ ratio: 1 });
});
