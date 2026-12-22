import { test, expect } from "@playwright/test";
import type { Page } from "@playwright/test";

/** D176 — a Banner or an InlineAlert that goes away with focus inside hands it
 * back to the element focused before, and so does one whose pressed action
 * goes. jsdom fires no focusout when a focused node is removed, and Chromium
 * does, so the unit tests alone would not show this. No screenshots. */

const focused = (page: Page) =>
  page.evaluate(() => {
    const el = document.activeElement;
    return !el || el === document.body ? "BODY" : (el.getAttribute("aria-label") ?? el.textContent?.trim());
  });

const open = (page: Page) =>
  page.goto("/iframe.html?id=feedback-messages--focus&globals=theme:light", { waitUntil: "networkidle" });
const press = async (page: Page, name: string) => {
  await page.getByRole("button", { name, exact: true }).focus();
  await page.keyboard.press("Enter");
};

for (const [name, button] of [
  ["a dismissed Banner", "Dismiss banner"],
  ["an InlineAlert its action removes", "Discard"],
  ["an InlineAlert whose action goes and which stays", "Retry"],
] as const) {
  test(`${name} hands focus back to where it was @interaction`, async ({ page }) => {
    await open(page);
    await page.getByRole("button", { name: "Save" }).focus();
    await press(page, button);
    await expect(page.getByRole("button", { name: button, exact: true })).toHaveCount(0);
    await expect.poll(() => focused(page)).toBe("Save");
  });
}

test("a mouse press on dismiss goes back too, and from nowhere it goes nowhere @interaction", async ({ page }) => {
  await open(page);
  await page.getByRole("button", { name: "Save" }).focus();
  await page.getByRole("button", { name: "Dismiss banner" }).click();
  await expect.poll(() => focused(page)).toBe("Save");

  await open(page);
  await page.getByRole("button", { name: "Dismiss banner" }).click();
  await expect(page.locator("[data-psi-banner]")).toHaveCount(0);
  expect(await focused(page)).toBe("BODY");
});

test("in a Dialog, the message hands focus back before the Dialog's rescue @interaction", async ({ page }) => {
  await open(page);
  await press(page, "Open import");
  await page.getByRole("button", { name: "Upload" }).focus();
  await press(page, "Discard in dialog");
  await expect.poll(() => focused(page)).toBe("Upload");
  // Past the frame in which the Dialog would act.
  await page.waitForTimeout(100);
  expect(await focused(page)).toBe("Upload");
});

test("a dialog opened from the message and closed again does not lose the place @interaction", async ({ page }) => {
  await open(page);
  await page.getByRole("button", { name: "Save" }).focus();
  await press(page, "Review");
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect.poll(() => focused(page)).toBe("Review");
  await page.keyboard.press("Tab");
  expect(await focused(page)).toBe("Dismiss banner");
  await page.keyboard.press("Enter");
  await expect.poll(() => focused(page)).toBe("Save");
});

test("messages dismissed one after the other lead back to the start @interaction", async ({ page }) => {
  await open(page);
  await page.getByRole("button", { name: "Save" }).focus();
  await page.getByRole("button", { name: "Dismiss banner" }).focus();
  await press(page, "Discard");
  await expect.poll(() => focused(page)).toBe("Dismiss banner");
  await page.keyboard.press("Enter");
  await expect.poll(() => focused(page)).toBe("Save");
});
