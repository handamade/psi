import { test, expect } from "@playwright/test";
import type { Page } from "@playwright/test";

/** D149 — Dialog reports a close it did not make, keeps Escape to itself,
 * and re-syncs to `open`, checked in a real browser.
 *
 * D149's own tests ran in jsdom against a stand-in for <dialog>: the `close`
 * event's timing and the form-submission close were written by hand, and the
 * close-watcher rule that force-closes a dialog on a second Escape does not
 * exist there. This spec drives the real element.
 *
 * The story's consumer ignores onClose, so `open` stays true, and lists every
 * reason it received in an <output>. No screenshots, so like
 * dialog-focus.interaction.spec.ts this passes on macOS as well as CI. Every
 * test carries the @interaction tag for `pnpm test:e2e`. */

const STORY = "/iframe.html?id=components-dialog--outside-close-harness&globals=theme:light";

const reasons = (page: Page) => page.getByRole("status", { name: "Close reasons" });

const dialogOpen = (page: Page) => page.evaluate(() => document.querySelector("dialog")?.open ?? null);

/** The browser dispatches `close` on a later task, so a close Dialog wrongly
 * reported would land after the action returns. Wait past it before asserting
 * that nothing was reported. */
const settle = (page: Page) => page.evaluate(() => new Promise((r) => setTimeout(r, 100)));

async function open(page: Page, { closeOnEscape = true } = {}) {
  await page.goto(STORY, { waitUntil: "networkidle" });
  if (!closeOnEscape) {
    // The visible indicator sits over the input, so click the label.
    await page.getByText("closeOnEscape", { exact: true }).click();
    await expect(page.getByRole("checkbox", { name: "closeOnEscape" })).not.toBeChecked();
  }
  await page.getByRole("button", { name: "Open dialog" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  expect(await dialogOpen(page)).toBe(true);
}

async function blurToBody(page: Page) {
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  expect(await page.evaluate(() => document.activeElement === document.body)).toBe(true);
}

test("Escape with focus inside the dialog reports esc @interaction", async ({ page }) => {
  await open(page);
  expect(await page.evaluate(() => document.activeElement?.closest("dialog") !== null)).toBe(true);
  await page.keyboard.press("Escape");
  await expect(reasons(page)).toHaveText("esc");
  await settle(page);
  // The browser made no close of its own: still one reason, still open.
  await expect(reasons(page)).toHaveText("esc");
  expect(await dialogOpen(page)).toBe(true);
});

test("Escape with focus on the page body reports esc @interaction", async ({ page }) => {
  await open(page);
  await blurToBody(page);
  await page.keyboard.press("Escape");
  await expect(reasons(page)).toHaveText("esc");
  await settle(page);
  await expect(reasons(page)).toHaveText("esc");
  expect(await dialogOpen(page)).toBe(true);
});

test("with closeOnEscape off, repeated Escape never closes the native dialog @interaction", async ({
  page,
}) => {
  await open(page, { closeOnEscape: false });
  // A second Escape after a prevented `cancel` is the one the close-watcher
  // rule force-closes; a force-close would show up as "external".
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await settle(page);
  expect(await dialogOpen(page)).toBe(true);
  await expect(reasons(page)).toHaveText("");

  await blurToBody(page);
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await settle(page);
  expect(await dialogOpen(page)).toBe(true);
  await expect(reasons(page)).toHaveText("");
});

test("a <form method=dialog> submit reports form, and the dialog reopens @interaction", async ({ page }) => {
  await open(page);
  await page.getByRole("button", { name: "Confirm" }).click();
  await expect(reasons(page)).toHaveText("form");
  expect(await page.evaluate(() => document.querySelector("dialog")?.returnValue)).toBe("confirmed");
  // `open` stayed true, so Dialog reopened the element and the page stays locked.
  await expect.poll(() => dialogOpen(page)).toBe(true);
  expect(await page.evaluate(() => document.body.style.overflow)).toBe("hidden");
  await settle(page);
  await expect(reasons(page)).toHaveText("form");
});

test("close() called from code reports external, and the dialog reopens @interaction", async ({ page }) => {
  await open(page);
  await page.evaluate(() => document.querySelector("dialog")?.close());
  await expect(reasons(page)).toHaveText("external");
  await expect.poll(() => dialogOpen(page)).toBe(true);
  expect(await page.evaluate(() => document.body.style.overflow)).toBe("hidden");
  // Reopened as a modal, not a non-modal show(): the rest of the page is inert.
  expect(await page.evaluate(() => document.querySelector("dialog")?.matches(":modal"))).toBe(true);
  await settle(page);
  await expect(reasons(page)).toHaveText("external");
});

test("a controlled close (open → false) reports nothing @interaction", async ({ page }) => {
  await open(page);
  await page.getByRole("button", { name: "Close", exact: true }).click();
  await expect.poll(() => dialogOpen(page)).toBe(false);
  await settle(page);
  await expect(reasons(page)).toHaveText("");
  expect(await page.evaluate(() => document.body.style.overflow)).toBe("");
});

test("unmounting an open dialog reports nothing @interaction", async ({ page }) => {
  await open(page);
  await page.getByRole("button", { name: "Remove" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await settle(page);
  await expect(reasons(page)).toHaveText("");
  expect(await page.evaluate(() => document.body.style.overflow)).toBe("");
});

/** D152: an open popover="auto" inside the dialog, focused or not, takes Escape. */
async function showPopover(page: Page, { focusInside }: { focusInside: boolean }) {
  await page.evaluate((focus) => {
    const dialog = document.querySelector("dialog")!;
    const pop = document.createElement("div");
    pop.id = "d152-pop";
    pop.setAttribute("popover", "auto");
    const btn = document.createElement("button");
    btn.textContent = "In popover";
    pop.append(btn);
    dialog.append(pop);
    pop.showPopover();
    if (focus) btn.focus();
  }, focusInside);
}

const popoverOpen = (page: Page) =>
  page.evaluate(() => document.getElementById("d152-pop")?.matches(":popover-open") ?? null);

test("an open native popover inside takes Escape before the dialog @interaction", async ({ page }) => {
  await open(page);
  await showPopover(page, { focusInside: true });
  await page.keyboard.press("Escape");
  await expect.poll(() => popoverOpen(page)).toBe(false);
  await settle(page);
  await expect(reasons(page)).toHaveText("");
  expect(await dialogOpen(page)).toBe(true);
  // With the popover gone, the next Escape is the dialog's.
  await page.keyboard.press("Escape");
  await expect(reasons(page)).toHaveText("esc");
});

test("with focus on the body, an open popover still takes Escape first @interaction", async ({ page }) => {
  await open(page);
  await showPopover(page, { focusInside: false });
  await blurToBody(page);
  await page.keyboard.press("Escape");
  await expect.poll(() => popoverOpen(page)).toBe(false);
  await settle(page);
  await expect(reasons(page)).toHaveText("");
  expect(await dialogOpen(page)).toBe(true);
});

// WebKit on Linux asked the dialog to close only after the key had come up. A page
// that is busy while the key is down made it so about every second time.
test("on a page that is busy while the key is down, Escape still closes the popover alone (D227) @interaction", async ({ page }) => {
  await open(page);
  await showPopover(page, { focusInside: false });
  await blurToBody(page);
  await page.evaluate(() =>
    window.addEventListener("keydown", () => {
      const end = performance.now() + 200;
      while (performance.now() < end);
    }, { once: true }),
  );
  await Promise.all([page.keyboard.down("Escape"), page.keyboard.up("Escape")]);
  await expect.poll(() => popoverOpen(page)).toBe(false);
  await settle(page);
  await expect(reasons(page)).toHaveText("");
  expect(await dialogOpen(page)).toBe(true);
  await page.keyboard.press("Escape");
  await expect(reasons(page)).toHaveText("esc");
});

test("a body Escape right after the top dialog is closed from code goes to the one below @interaction", async ({
  page,
}) => {
  await open(page);
  await page.getByRole("button", { name: "Open nested" }).click();
  await expect(page.getByRole("dialog", { name: "Inner dialog" })).toBeVisible();
  // In one task, before the inner dialog's `close` event: close it, drop
  // focus to the body, and press Escape there.
  const prevented = await page.evaluate(() => {
    const inner = document.querySelectorAll("dialog")[1];
    inner.close();
    (document.activeElement as HTMLElement | null)?.blur();
    const e = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
    document.body.dispatchEvent(e);
    return e.defaultPrevented;
  });
  expect(prevented).toBe(true);
  await expect(reasons(page)).toContainText("inner:external");
  // Only the outer dialog's reason is a bare "esc".
  expect((await reasons(page).textContent())?.split(",")).toContain("esc");
});
