import { test, expect } from "@playwright/test";
import type { Page } from "@playwright/test";

/** D177 — what closes a Dialog and where focus goes, in a real browser: real
 * keys, a real drag, the real top layer and the platform's own focus restore,
 * none of which jsdom has. No screenshots, so this passes on macOS as well as
 * CI. Every test carries the @interaction tag for `pnpm test:e2e`. */

const STORY = "/iframe.html?id=components-dialog--closing-harness&globals=theme:light";

const log = (page: Page) => page.getByRole("status", { name: "Log" });
const focusedText = (page: Page) =>
  page.evaluate(() => {
    const el = document.activeElement;
    return !el || el === document.body ? "BODY" : (el.getAttribute("aria-label") ?? el.textContent?.trim() ?? "");
  });
const activeTag = (page: Page) => page.evaluate(() => document.activeElement?.tagName ?? null);
/** Past a frame, the `close` event and the rescue. */
const settle = (page: Page) => page.evaluate(() => new Promise((r) => setTimeout(r, 150)));

async function openForm(page: Page) {
  await page.goto(STORY, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Actions" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("menuitem", { name: "Rename" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog", { name: "Rename project" })).toBeVisible();
}

async function openBoth(page: Page) {
  await page.goto(STORY, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Open both" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog", { name: "Inner dialog" })).toBeVisible();
}

/** Which dialog a point in the middle of the inner one hits. */
const onTop = (page: Page) =>
  page.evaluate(() => {
    const box = [...document.querySelectorAll("dialog")]
      .find((d) => d.querySelector(":scope > * h2")?.textContent === "Inner dialog")!
      .getBoundingClientRect();
    return document
      .elementFromPoint(box.x + box.width / 2, box.y + box.height / 2)
      ?.closest("dialog")
      ?.querySelector("h2")?.textContent;
  });

test("a dialog opened from a menu item returns focus to the menu's trigger @interaction", async ({ page }) => {
  await openForm(page);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: "Rename project" })).toBeHidden();
  expect(await focusedText(page)).toBe("Actions");
  await expect(log(page)).toHaveText("form:esc,form-focus:close");
});

/* The browser's own close request also ended in onClose("esc") here, but it
 * cannot always be stopped, so Psi must take the key before it is made. */
test("Escape in an element moved into the dialog is Psi's: no close request from the browser @interaction", async ({
  page,
}) => {
  await openForm(page);
  await page.evaluate(() => {
    const editor = document.getElementById("closing-harness-editor")!;
    [...document.querySelectorAll("dialog")].find((d) => d.open)!.append(editor);
    editor.focus();
    const seen: string[] = ((window as unknown as { seen: string[] }).seen = []);
    window.addEventListener("keydown", (e) => seen.push(`keydown prevented:${e.defaultPrevented}`));
    document.addEventListener("cancel", () => seen.push("cancel"), true);
  });
  expect(await focusedText(page)).toBe("Editor");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: "Rename project" })).toBeHidden();
  await settle(page);
  expect(await page.evaluate(() => (window as unknown as { seen: string[] }).seen)).toEqual(["keydown prevented:true"]);
  await expect(log(page)).toHaveText("form:esc,form-focus:close");
});

test("a drag from inside to the backdrop keeps the dialog open; a backdrop click closes it @interaction", async ({
  page,
}) => {
  await openForm(page);
  const field = (await page.getByRole("textbox", { name: "Name" }).boundingBox())!;
  await page.mouse.move(field.x + 40, field.y + field.height / 2);
  await page.mouse.down();
  await page.mouse.move(20, 20, { steps: 5 });
  await page.mouse.up();
  await settle(page);
  await expect(page.getByRole("dialog", { name: "Rename project" })).toBeVisible();
  await expect(log(page)).toHaveText("");
  await page.mouse.click(20, 20);
  await expect(page.getByRole("dialog", { name: "Rename project" })).toBeHidden();
  await expect(log(page)).toContainText("form:backdrop");
});

test("a footer button and Enter in a field both submit the body's form @interaction", async ({ page }) => {
  await openForm(page);
  await page.getByRole("textbox", { name: "Name" }).fill("Phi");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(log(page)).toContainText("submit:Phi");
  await openForm(page);
  await page.getByRole("textbox", { name: "Name" }).fill("Chi");
  await page.keyboard.press("Enter");
  await expect(log(page)).toContainText("submit:Chi");
});

test("a pager that disables its arrow in a transition keeps focus in the pager @interaction", async ({ page }) => {
  await openForm(page);
  await page.getByRole("button", { name: /next/i }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: /next/i })).toBeDisabled();
  await settle(page);
  expect(await page.evaluate(() => document.activeElement?.getAttribute("aria-current"))).toBe("page");
  await expect(log(page)).toHaveText("");
});

test("a control React re-orders keeps focus, and is still rescued when it goes @interaction", async ({ page }) => {
  await openForm(page);
  // Both directions: React moves the other node in one of them.
  for (const name of ["First", "Second", "First"]) {
    await page.getByRole("button", { name, exact: true }).focus();
    await page.keyboard.press("Enter");
    await settle(page);
    expect(await focusedText(page)).toBe(name);
  }
  await page.evaluate(() => document.activeElement!.remove());
  await expect.poll(() => activeTag(page)).toBe("DIALOG");
  await expect(log(page)).toHaveText("form-focus:rescue");
});

test("nested dialogs opened in one commit: the inner one is on top and focus goes back in order @interaction", async ({
  page,
}) => {
  await openBoth(page);
  expect(await onTop(page)).toBe("Inner dialog");
  expect(await page.evaluate(() => document.activeElement?.closest("dialog")?.querySelector("h2")?.textContent)).toBe(
    "Inner dialog",
  );
  await settle(page);
  await expect(log(page)).toHaveText("");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: "Inner dialog" })).toBeHidden();
  expect(await page.evaluate(() => document.activeElement?.closest("dialog")?.querySelector("h2")?.textContent)).toBe(
    "Outer dialog",
  );
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(await focusedText(page)).toBe("Open both");
  await expect(log(page)).toHaveText("inner:esc,inner-focus:close,outer:esc,outer-focus:unmount");
});

test("nested dialogs removed together return focus to the opener @interaction", async ({ page }) => {
  await openBoth(page);
  await page.getByRole("button", { name: "Remove both" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await settle(page);
  expect(await focusedText(page)).toBe("Open both");
  await expect(log(page)).toHaveText("inner-focus:unmount,outer-focus:unmount");
});

test("nested dialogs hidden and shown by Activity come back in order, and still return focus @interaction", async ({
  page,
}) => {
  await openBoth(page);
  await page.getByRole("button", { name: "Hide and show" }).click();
  // The log, not toBeHidden(): they are hidden for 50ms, which a poll can miss.
  await expect(log(page)).toHaveText("inner-focus:unmount,outer-focus:unmount");
  await expect(page.getByRole("dialog", { name: "Inner dialog" })).toBeVisible();
  await settle(page);
  expect(await onTop(page)).toBe("Inner dialog");
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await settle(page);
  expect(await focusedText(page)).toBe("Open both");
});

/* Chromium delivers `close` at the start of a frame. What an app or Psi closes
 * in answer to it has its own event in the next one, after this frame's
 * callbacks. Psi must still know that event as its own. */
test("an outer dialog closed from code and kept open brings the inner one back, still open @interaction", async ({
  page,
}) => {
  await openBoth(page);
  await page.getByRole("button", { name: "Close outer from code" }).click();
  await expect(log(page)).toContainText("outer:external");
  await settle(page);
  await expect(log(page)).not.toContainText("inner:");
  await expect(page.getByRole("dialog", { name: "Inner dialog" })).toBeVisible();
  expect(await onTop(page)).toBe("Inner dialog");
});

// A guard only. It is StrictMode's second effect run that closes a dialog in
// that frame, and Storybook builds production React, which has none.
test("a second step opened from onClose stays open @interaction", async ({ page }) => {
  await page.goto(STORY, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Two steps" }).click();
  await page.getByRole("button", { name: "Next" }).click();
  await expect(page.getByRole("dialog", { name: "Step two" })).toBeVisible();
  await settle(page);
  await expect(page.getByRole("dialog", { name: "Step two" })).toBeVisible();
  await expect(log(page)).toHaveText("one:form");
});

test("a centred dialog is exactly its width, at any border width @interaction", async ({ page }) => {
  await page.goto("/iframe.html?id=components-dialog--default&globals=theme:light", { waitUntil: "networkidle" });
  // offsetWidth: layout size, untouched by the opening animation's scale.
  const width = () => page.evaluate(() => document.querySelector("dialog")!.offsetWidth);
  expect(await width()).toBe(400);
  await page.evaluate(() => document.documentElement.style.setProperty("--psi-border-width", "2px"));
  expect(await width()).toBe(400);
});

test("the Checkbox box is 18px at any border width @interaction", async ({ page }) => {
  await page.goto("/iframe.html?id=components-dialog--outside-close-harness&globals=theme:light", {
    waitUntil: "networkidle",
  });
  const box = () =>
    page.evaluate(() => {
      const r = document.querySelector("input[type=checkbox] + *")!.getBoundingClientRect();
      return [r.width, r.height];
    });
  expect(await box()).toEqual([18, 18]);
  await page.evaluate(() => document.documentElement.style.setProperty("--psi-border-width", "2px"));
  expect(await box()).toEqual([18, 18]);
});

test("the reveal-once pattern starts on the value, with Psi's ring, and Escape does nothing @interaction", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/iframe.html?id=patterns-presets--reveal-once&viewMode=story&globals=theme:light");
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  const focused = await page.evaluate(() => {
    const el = document.activeElement as HTMLElement;
    const { outlineStyle, outlineWidth } = getComputedStyle(el);
    return { text: el.textContent, outlineStyle, outlineWidth };
  });
  expect(focused.text).toContain("psi_live_");
  expect([focused.outlineStyle, focused.outlineWidth]).toEqual(["solid", "2px"]);
  await page.keyboard.press("Escape");
  await expect(dialog).toBeVisible();
});
