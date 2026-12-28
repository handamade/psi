import { test, expect } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";

/** A press takes the focus from a control, its Field's error comes or goes, and
 * everything below moves before the release: the browser then gives the button
 * no click. A Field waits with its message line until the press ends. Only a
 * real press shows this, and only where there is layout. */

test.describe.configure({ mode: "parallel" });

// Storybook drops an argument from the address when it holds a full stop or a comma.
const LONG = "Enter an amount from 10 to 500 with a comma before the cents and no currency sign";

async function open(page: Page, args: Record<string, string | boolean> = {}) {
  // Storybook writes a boolean as !true.
  const query = Object.entries(args)
    .map(([key, value]) => `${key}:${typeof value === "boolean" ? `!${value}` : encodeURIComponent(value)}`)
    .join(";");
  await page.goto(`/iframe.html?id=components-field--error-on-leaving&globals=theme:light&args=${query}`, { waitUntil: "networkidle" });
  const field = page.locator("[data-psi-field]").nth(1);
  return {
    amount: field.locator("input"),
    send: page.getByRole("button", { name: "Send" }),
    sent: page.locator("output"),
    error: page.locator("[data-psi-field-error]:not(:empty)"),
    field,
  };
}

/** Moves the mouse to `fromTop` px below the target's top edge. */
async function pointAt(page: Page, target: Locator, fromTop: number) {
  const box = (await target.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + fromTop);
  return box;
}

async function press(page: Page, target: Locator, fromTop: number) {
  await pointAt(page, target, fromTop);
  await page.mouse.down();
  await page.waitForTimeout(80);
  await page.mouse.up();
}

// Some of these landed before too: where nothing moves, or not far enough. They hold the rest of the button.
const leave: [name: string, args: Record<string, string | boolean>][] = [
  ["no description", {}],
  ["a one-line description", { description: "In euros" }],
  ["an error that wraps", { description: "In euros", error: LONG }],
  ["no description, an error that wraps", { error: LONG }],
  ["the error on another field", { onOther: true }],
  ["in a Dialog", { inDialog: true }],
];

for (const [name, args] of leave) {
  for (const fromTop of [4, 16, 28]) {
    test(`a press ${fromTop}px into the button sends the form: ${name} @interaction`, async ({ page }) => {
      const { amount, send, sent, error } = await open(page, args);
      await amount.focus();
      await press(page, send, fromTop);
      await expect(sent).toHaveText("Sent 1");
      await expect(error).toHaveText(args.error === LONG ? LONG : "Enter an amount");
    });
  }
}

test("a NumberInput's problem does not take the click @interaction", async ({ page }) => {
  const { amount, send, sent, error } = await open(page, { control: "number" });
  await amount.fill("abc");
  await press(page, send, 4);
  await expect(sent).toHaveText("Sent 1");
  await expect(error).toHaveText("Enter an amount");
});

test("an error that goes does not take the click @interaction", async ({ page }) => {
  const { amount, send, sent, error } = await open(page, { startError: "Enter an amount" });
  await amount.fill("12");
  await press(page, send, 28);
  await expect(sent).toHaveText("Sent 1");
  await expect(error).toHaveCount(0);
});

test("a press on something other than a button lands @interaction", async ({ page }) => {
  const { amount } = await open(page);
  await amount.focus();
  await press(page, page.getByText("Agree", { exact: true }), 2);
  await expect(page.getByRole("checkbox", { name: "Agree" })).toBeChecked();
});

test("a press on a link in the description lands @interaction", async ({ page }) => {
  const { amount, sent, error } = await open(page, { descriptionLink: true });
  await amount.focus();
  await press(page, page.getByRole("link", { name: "Rules" }), 8);
  await expect(sent).toHaveText("Sent 1");
  await expect(error).toHaveText("Enter an amount");
});

test("while the button is down the field is marked and nothing moves; the error comes with the release @interaction", async ({ page }) => {
  const { amount, send, error, field } = await open(page, { description: "In euros", error: LONG });
  await amount.focus();
  const before = await pointAt(page, send, 4);
  await page.mouse.down();
  await expect(amount).toHaveAttribute("aria-invalid", "true");
  await expect(field.getByText("In euros")).toBeVisible();
  await expect(error).toHaveCount(0);
  await expect(amount).toHaveAccessibleDescription("In euros");
  // Its middle: a held button is drawn a little smaller (D229).
  const held = (await send.boundingBox())!;
  expect(held.y + held.height / 2).toBeCloseTo(before.y + before.height / 2, 1);
  await page.mouse.up();
  await expect(error).toHaveText(LONG);
  await expect(amount).toHaveAccessibleDescription(LONG);
  expect((await send.boundingBox())!.y).toBeGreaterThan(before.y);
});

test("the keyboard gets the error at once @interaction", async ({ page }) => {
  const { amount, error } = await open(page);
  await amount.focus();
  await page.keyboard.press("Tab");
  await expect(error).toHaveText("Enter an amount");
});

test("the error is there for the submit, and is announced once @interaction", async ({ page }) => {
  const { amount, send, sent } = await open(page);
  await page.evaluate(() => {
    document.addEventListener("submit", () => {
      document.title = document.querySelector("[data-psi-field-error]:not(:empty)")?.textContent ?? "none";
    }, true);
  });
  await amount.focus();
  await press(page, send, 16);
  await expect(sent).toHaveText("Sent 1");
  expect(await page.title()).toBe("Enter an amount");
  await expect(sent).toHaveAttribute("data-announced", "Enter an amount");
});

test("a press on the calendar button of the field itself opens the calendar, in a Dialog that grows both ways @interaction", async ({ page }) => {
  const { amount, field, error } = await open(page, { control: "date", inDialog: true });
  await amount.fill("abc");
  const button = field.locator("[data-psi-date-open]");
  await press(page, button, (await button.boundingBox())!.height - 2);
  await expect(field.getByRole("grid")).toBeVisible();
  await expect(error).toHaveText("Enter an amount");
});

test("a drag on a slider shows the error as it comes @interaction", async ({ page }) => {
  const { amount, error } = await open(page, { control: "slider", onOther: true });
  await amount.focus();
  const box = (await amount.boundingBox())!;
  const y = box.y + box.height / 2;
  await page.mouse.move(box.x + box.width * 0.5, y);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.9, y, { steps: 4 });
  await expect(error).toHaveText("Enter an amount");
  await page.mouse.up();
});

test("a press that opens a native select does not hold the error back @interaction", async ({ page }) => {
  const { amount, error } = await open(page);
  await amount.focus();
  await pointAt(page, page.getByLabel("Currency"), 16);
  await page.mouse.down();
  await expect(error).toHaveText("Enter an amount");
  await page.mouse.up();
});

/** Each ends a press that gets no `mouseup` here, or one too late. */
const ends: [name: string, act: (page: Page) => Promise<unknown>][] = [
  ["released outside the window", async (page) => {
    await page.mouse.move(-50, -50);
    await page.mouse.up();
  }],
  ["another window takes over", (page) => page.evaluate(() => window.dispatchEvent(new Event("blur")))],
  ["a menu opens", (page) => page.evaluate(() => document.body.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true })))],
  ["a drag begins", (page) => page.evaluate(() => document.body.dispatchEvent(new DragEvent("dragstart", { bubbles: true })))],
  ["the browser cancels the pointer", (page) => page.evaluate(() => document.body.dispatchEvent(new PointerEvent("pointercancel", { bubbles: true })))],
  ["the mouse is back with no button down", (page) => page.evaluate(() => document.body.dispatchEvent(new MouseEvent("mousemove", { bubbles: true, buttons: 0 })))],
  ["the keyboard takes over", (page) => page.keyboard.press("Tab")],
];

for (const [name, act] of ends) {
  test(`the error does not stay back: ${name} @interaction`, async ({ page }) => {
    const { amount, send, error } = await open(page);
    await amount.focus();
    await pointAt(page, send, 4);
    await page.mouse.down();
    await expect(amount).toHaveAttribute("aria-invalid", "true");
    await page.mouse.move(400, 400);
    await page.keyboard.down("Shift");
    await expect(error).toHaveCount(0);
    await page.keyboard.up("Shift");
    await act(page);
    await expect(error).toHaveText("Enter an amount");
  });
}

test.describe("touch", () => {
  test.use({ hasTouch: true });
  test("a tap sends the form @interaction", async ({ page }) => {
    const { amount, send, sent, error } = await open(page);
    await amount.focus();
    const box = (await send.boundingBox())!;
    await page.touchscreen.tap(box.x + box.width / 2, box.y + 16);
    await expect(sent).toHaveText("Sent 1");
    await expect(error).toHaveText("Enter an amount");
  });
});
