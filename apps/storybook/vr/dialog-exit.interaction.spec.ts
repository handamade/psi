import { test, expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import { chromiumOnly, notIn } from "./engines";
import { bodyOf, focused, gotoHarness, openHarness, settle } from "./dialog-harness";

/** D201 — a Dialog's closing animation, slowed down so that a test can look at
 * its middle. What must not wait for it: focus, onClose and the page. */

const NO_EXIT = "Firefox and Safari take a closed dialog off the screen at once: neither animates `overlay` yet";

/** The entrance reads the same tokens and would run again: end it. */
const slow = async (page: Page) => {
  await page.addStyleTag({ content: ":root { --psi-motion-move-duration: 3s; --psi-motion-move-ease: linear; }" });
  await page.evaluate(() => document.querySelector("dialog")?.getAnimations({ subtree: true }).forEach((a) => a.finish()));
};

/** Half way through every running animation, how the dialog looks. */
const middle = (page: Page) =>
  page.evaluate(() => {
    const d = document.querySelector("dialog")!;
    const running = d.getAnimations({ subtree: true });
    for (const a of running) {
      a.pause();
      a.currentTime = 1500;
    }
    const style = getComputedStyle(d);
    const backdrop = getComputedStyle(d, "::backdrop");
    const b = d.getBoundingClientRect();
    return {
      running: running.length > 0,
      open: d.open,
      display: style.display,
      opacity: Math.round(Number(style.opacity) * 10) / 10,
      backdrop: Math.round(Number(backdrop.opacity) * 10) / 10,
      left: Math.round(b.left),
      right: Math.round(b.right),
      width: Math.round(b.width),
      top: Math.round(b.top),
      height: Math.round(b.height),
    };
  });

const place = (page: Page) =>
  page.evaluate(() => {
    const b = document.querySelector("dialog")!.getBoundingClientRect();
    return { left: Math.round(b.left), width: Math.round(b.width), top: Math.round(b.top), height: Math.round(b.height) };
  });

test("a centred dialog fades where it is, long body and all @interaction", async ({ page }) => {
  chromiumOnly(NO_EXIT);
  await openHarness(page);
  const before = await place(page);
  await slow(page);
  await page.keyboard.press("Escape");
  const mid = await middle(page);
  expect(mid).toMatchObject({ ...before, running: true, open: false, display: "flex", opacity: 0.5, backdrop: 0.5 });
});

for (const [dir, placement, edge] of [
  ["ltr", "inline-end", "right"],
  ["ltr", "inline-start", "left"],
  ["rtl", "inline-end", "left"],
  ["rtl", "inline-start", "right"],
] as const) {
  test(`${dir}: an ${placement} drawer slides out to the ${edge}, the way it came @interaction`, async ({ page }) => {
    chromiumOnly(NO_EXIT);
    await gotoHarness(page, { placement });
    await page.evaluate((d) => { document.documentElement.dir = d; }, dir);
    await slow(page);
    await page.getByRole("button", { name: "Open", exact: true }).click();
    const half = edge === "right" ? { left: 1000 - 280 } : { left: -280 };
    expect(await middle(page)).toMatchObject({ open: true, width: 560, ...half });
    await page.evaluate(() => document.querySelector("dialog")!.getAnimations({ subtree: true }).forEach((a) => a.finish()));
    await page.keyboard.press("Escape");
    expect(await middle(page)).toMatchObject({ open: false, running: true, opacity: 1, width: 560, height: 800, ...half });
  });
}

test("focus, onClose and the page do not wait for the picture @interaction", async ({ page }) => {
  chromiumOnly(NO_EXIT);
  await openHarness(page);
  await slow(page);
  await page.keyboard.press("Escape");
  expect((await middle(page)).running).toBe(true);
  expect(await focused(page)).toBe("button:Open");
  await expect(page.getByRole("status", { name: "Log" })).toHaveText("esc,focus:close");
  expect(await page.evaluate(() => document.body.style.overflow)).toBe("");
  // The page takes a real press right where the dialog and its backdrop still are.
  await page.evaluate(() => {
    const b = [...document.querySelectorAll("button")].find((el) => el.textContent === "Behind")!;
    b.style.cssText = "position:fixed;left:480px;top:400px";
  });
  await page.mouse.click(490, 410);
  await expect(page.getByRole("status", { name: "Clicks" })).toHaveText("1");
});

test("Tab does not go into a dialog that is closing, and a screen reader does not see it @interaction", async ({ page }) => {
  chromiumOnly(NO_EXIT);
  await openHarness(page);
  await slow(page);
  await page.keyboard.press("Escape");
  expect((await middle(page)).display).toBe("flex");
  await page.keyboard.press("Tab");
  expect(await focused(page)).toBe("button:Behind");
  for (let i = 0; i < 4; i++) {
    await page.keyboard.press("Tab");
    expect(await page.evaluate(() => document.activeElement!.closest("dialog"))).toBeNull();
  }
  const tree = await (await page.context().newCDPSession(page)).send("Accessibility.getFullAXTree");
  const names = tree.nodes.filter((n) => !n.ignored).map((n) => n.name?.value);
  expect(names).toContain("Behind");
  expect(names).not.toContain("Done");
});

test("a dialog opened again while it closes is whole again @interaction", async ({ page }) => {
  const dialog = await openHarness(page);
  await slow(page);
  await page.keyboard.press("Escape");
  await middle(page);
  await page.keyboard.press("Enter"); // focus is on Open
  await expect(dialog).toHaveJSProperty("open", true);
  await page.evaluate(() => document.querySelector("dialog")!.getAnimations({ subtree: true }).forEach((a) => a.finish()));
  expect(await dialog.evaluate((d) => [getComputedStyle(d).opacity, d.matches(":modal")])).toEqual(["1", true]);
  expect(await focused(page)).toBe("button:Close dialog");
});

test("opened again while it closes, the first control gets the focus, not the body @interaction", async ({ page }) => {
  chromiumOnly(NO_EXIT);
  const dialog = await openHarness(page, { dismissible: false });
  await settle(page);
  await slow(page);
  await dialog.getByRole("button", { name: "Done" }).click();
  expect((await middle(page)).running).toBe(true);
  await page.keyboard.press("Enter"); // focus is on Open
  await expect(dialog).toHaveJSProperty("open", true);
  expect(await focused(page)).toBe("button:Remove");
});

test("a dialog scrolled down fades with the lines it was showing @interaction", async ({ page }) => {
  chromiumOnly(NO_EXIT);
  const dialog = await openHarness(page);
  const top = () => bodyOf(dialog).evaluate((el) => el.scrollTop);
  await bodyOf(dialog).evaluate((el) => { el.scrollTop = 300; });
  await settle(page);
  await slow(page);
  await page.keyboard.press("Escape");
  expect((await middle(page)).running).toBe(true);
  await settle(page);
  expect(await top()).toBe(300);
});

test("a dialog closed in the middle of its entrance does not stay @interaction", async ({ page }) => {
  await gotoHarness(page);
  await slow(page);
  await page.getByRole("button", { name: "Open", exact: true }).click();
  await page.keyboard.press("Escape");
  // Well within the 3s of the animation: focus does not wait for it.
  await expect.poll(() => focused(page), { timeout: 1000 }).toBe("button:Open");
  await page.evaluate(() => document.querySelector("dialog")!.getAnimations({ subtree: true }).forEach((a) => a.finish()));
  await expect(page.locator("dialog").first()).toBeHidden({ timeout: 500 });
});

test("a dialog closed by its own form fades too @interaction", async ({ page }) => {
  chromiumOnly(NO_EXIT);
  await openHarness(page, { inside: "form", paragraphs: 2 });
  await slow(page);
  await page.getByRole("button", { name: "Send form" }).click();
  await settle(page);
  expect(await middle(page)).toMatchObject({ running: true, open: false, display: "flex" });
  await expect(page.getByRole("status", { name: "Log" })).toHaveText("form");
});

// React takes the node away, so the picture is of its last moment in the page: a
// fade that began there would flash in a browser that paints before the removal.
test("a dialog the app removes starts no animation @interaction", async ({ page }) => {
  const dialog = await openHarness(page);
  await slow(page);
  await page.evaluate(() => {
    const d = document.querySelector("dialog")!;
    const close = d.close.bind(d);
    d.close = (value) => {
      close(value);
      (window as unknown as { atClose: unknown }).atClose = [getComputedStyle(d).display, d.getAnimations({ subtree: true }).length];
    };
  });
  await dialog.getByRole("button", { name: "Remove" }).click();
  await expect(page.locator("dialog")).toHaveCount(0);
  expect(await page.evaluate(() => (window as unknown as { atClose: unknown }).atClose)).toEqual(["none", 0]);
  expect(await focused(page)).toBe("button:Open");
});

// It is on the top layer by itself, so the dialog's fade does not reach it.
test("a Popover left open in it goes at once, and takes no Escape @interaction", async ({ page }) => {
  chromiumOnly(NO_EXIT);
  await page.goto("/iframe.html?id=components-popover--in-a-dialog&globals=theme:light", { waitUntil: "networkidle" });
  const popover = page.locator("[data-psi-popover]");
  await expect(popover).toBeVisible();
  await slow(page);
  await page.getByRole("button", { name: "Apply" }).click();
  expect(await middle(page)).toMatchObject({ running: true, open: false, display: "flex" });
  expect(await popover.evaluate((el) => [el.matches(":popover-open"), el.checkVisibility()])).toEqual([true, false]);
});

for (const [when, inside] of [["with it", "record"], ["just after it", "late"]] as const) {
  test(`a dialog whose content goes away ${when} goes at once @interaction`, async ({ page }) => {
    const dialog = await openHarness(page, { inside, paragraphs: 1 });
    await settle(page);
    await slow(page);
    await page.keyboard.press("Escape");
    await settle(page);
    expect(await dialog.evaluate((d) => getComputedStyle(d).display)).toBe("none");
    // The next time it is whole again.
    await page.keyboard.press("Enter"); // focus is on Open
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText("Acme Corp");
    await expect(dialog).not.toHaveAttribute("data-psi-still");
  });
}

test("the page's own scrollbar comes back without moving a closing dialog @interaction", async ({ playwright, baseURL }) => {
  chromiumOnly("starts a Chromium of its own, to see scrollbars");
  // Headless Chromium hides scrollbars, and one that takes no room moves nothing.
  const browser = await playwright.chromium.launch({ ignoreDefaultArgs: ["--hide-scrollbars"] });
  try {
    for (const placement of ["center", "inline-end"]) {
      const page = await browser.newPage({ baseURL, viewport: { width: 1000, height: 800 } });
      await gotoHarness(page, { placement });
      await page.addStyleTag({ content: "::-webkit-scrollbar { width: 15px } body { min-height: 3000px }" });
      const width = () => page.evaluate(() => document.documentElement.clientWidth);
      expect(await width()).toBe(985);
      await slow(page);
      await page.getByRole("button", { name: "Open", exact: true }).click();
      await page.evaluate(() => document.querySelector("dialog")!.getAnimations({ subtree: true }).forEach((a) => a.finish()));
      expect(await width()).toBe(1000);
      const before = await place(page);
      await page.keyboard.press("Escape");
      expect(await width()).toBe(985);
      const start = await page.evaluate(() => {
        const d = document.querySelector("dialog")!;
        const all = d.getAnimations({ subtree: true });
        for (const a of all) { a.pause(); a.currentTime = 0; }
        return all.length;
      });
      expect(start).toBeGreaterThan(0);
      expect(await place(page)).toEqual(before);
    }
  } finally {
    await browser.close();
  }
});

test("under reduced motion it is gone at once @interaction", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const dialog = await openHarness(page);
  await page.keyboard.press("Escape");
  await settle(page);
  expect(await dialog.evaluate((d) => getComputedStyle(d).display)).toBe("none");
});

test("without the preset slowed down it is gone in a quarter of a second @interaction", async ({ page }) => {
  chromiumOnly(NO_EXIT);
  const dialog = await openHarness(page);
  expect(
    await dialog.evaluate(async (d: HTMLDialogElement) => {
      d.querySelector("button")!.click();
      await new Promise((r) => setTimeout(r));
      const all = d.getAnimations({ subtree: true });
      return all.length > 0 && all.every((a) => a.effect!.getComputedTiming().duration === 200);
    }),
  ).toBe(true);
  await expect(dialog).toBeHidden();
});

// The spec that fails when a browser starts to animate the end: then the ones
// above can run in it.
test("a browser that cannot animate it takes the dialog away at once, and the rest is the same (D218) @interaction", async ({ page }) => {
  notIn(["chromium"], "Chromium animates it");
  const dialog = await openHarness(page);
  await slow(page);
  await page.keyboard.press("Escape");
  expect(await dialog.evaluate((d) => getComputedStyle(d).display)).toBe("none");
  expect(await focused(page)).toBe("button:Open");
  await expect(page.getByRole("status", { name: "Log" })).toHaveText("esc,focus:close");
  expect(await page.evaluate(() => document.body.style.overflow)).toBe("");
});
