import { test, expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import { belowAnchorFloor } from "./below-anchor-floor.js";
import { settled } from "./settled";
import { chromiumOnly, engine, notIn, TOOL } from "./engines";

/** D231: a popup grows from the corner where it meets its control and closes
 * quicker than it opened. What must not wait for it: focus, keys, a press, and
 * who else can reach the panel. */

test.describe.configure({ mode: "parallel" });

const NO_EXIT = "Firefox and Safari take a closed popup off the screen at once: neither animates `overlay` yet";

const goto = async (page: Page, id: string) => {
  await page.goto(`/iframe.html?id=components-${id}&globals=theme:light`, { waitUntil: "networkidle" });
  await settled(page);
};

/** Long enough to look at the middle. Linear, or a look at the middle depends on
 * the curve. */
const slow = (page: Page, open = "4s", close = "4s") =>
  page.addStyleTag({
    content: `:root { --psi-motion-settle-duration: ${open}; --psi-motion-settle-ease: linear; --psi-motion-feedback-duration: ${open}; --psi-motion-feedback-ease: linear;
      --psi-motion-move-duration: ${close}; --psi-motion-move-ease: linear; }`,
  });

/** What is drawn of a popup, at `at` ms of its movement when that is given.
 *
 * Of a panel that turned over, each browser hides the scale in another place while
 * it moves: Chromium's box is without it, Firefox's style names none, nor the
 * opacity. So where Firefox's style names none, it is read from the box. The
 * corner holds in all. */
const look = (page: Page, selector: string, at?: number) =>
  page.locator(selector).first().evaluate((el, { at, byBox }) => {
    const running = el.getAnimations();
    if (at !== undefined) for (const a of running) { a.pause(); a.currentTime = at; }
    const style = getComputedStyle(el);
    const one = (n: number) => Math.round(n * 100) / 100;
    const b = el.getBoundingClientRect();
    return {
      open: el.matches(":popover-open"),
      moving: running.length > 0,
      display: style.display,
      opacity: one(Number(style.opacity)),
      scale:
        style.scale !== "none" ? one(Number.parseFloat(style.scale))
        // offsetWidth is rounded: up to a pixel is no scale.
        : byBox && (el as HTMLElement).offsetWidth - b.width > 1 ? one(b.width / (el as HTMLElement).offsetWidth)
        : 1,
      // Firefox writes the depth too.
      origin: (el as HTMLElement).style.transformOrigin.split(" ").slice(0, 2).join(" "),
      left: b.left, top: b.top, right: b.right, bottom: b.bottom,
    };
  }, { at, byBox: engine() === "firefox" });

const MENU = "[data-psi-menu]:not([data-psi-submenu])";
const SUBMENU = "[data-psi-submenu]:popover-open";
const PANEL = "[data-psi-popover]";
const LIST = "[data-psi-combobox-popup]";
const HINT = '[role="tooltip"]';

/** Puts the control at a place in the window, where the panel turns over. */
const moveControl = (page: Page, css: string) =>
  page.locator("[data-psi-popover-trigger]").first().evaluate((el, css) => { (el as HTMLElement).style.cssText += `; position: fixed; ${css}`; }, css);

for (const floor of ["with CSS anchors", "without them"]) {
  test.describe(floor, () => {
    let switchedOff = () => 1;
    test.beforeEach(async ({ page }) => {
      if (floor === "without them") switchedOff = await belowAnchorFloor(page);
    });
    test.afterEach(() => expect(switchedOff()).toBeGreaterThan(0));

    for (const [where, css, dir, origin] of [
      ["under its button", "inset: 100px auto auto 100px", "ltr", "0% 0%"],
      ["over it, turned over at the window's edge", "inset: auto auto 10px 100px", "ltr", "0% 100%"],
      ["from the end, turned over at its side", "inset: 100px 10px auto auto", "ltr", "100% 0%"],
      ["right to left", "inset: 100px 100px auto auto", "rtl", "100% 0%"],
    ] as const) {
      test(`a popover grows from the corner it shares with its button: ${where} @interaction`, async ({ page }) => {
        await goto(page, "popover--placement-bottom-start");
        const button = page.locator("[data-psi-popover-trigger] button").first();
        if (await look(page, PANEL).then((l) => l.open)) await page.keyboard.press("Escape");
        await settled(page);
        await page.evaluate((dir) => (document.documentElement.dir = dir), dir);
        await moveControl(page, css);
        await button.click();
        await settled(page);
        const rest = await look(page, PANEL);
        expect(rest).toMatchObject({ open: true, moving: false, opacity: 1, scale: 1, origin });
        await page.keyboard.press("Escape");
        await settled(page);

        // Again, stopped at the start: the corner is where it is at rest.
        await slow(page);
        await button.click();
        const start = await look(page, PANEL, 0);
        expect(start).toMatchObject({ open: true, scale: 0.9, origin });
        const untold = engine() === "firefox" && floor === "with CSS anchors" && where.includes("turned over");
        if (!untold) expect(start.opacity).toBe(0);
        const [x, y] = origin.split(" ");
        const sideX = x === "0%" ? "left" : "right";
        const sideY = y === "0%" ? "top" : "bottom";
        expect(Math.abs(start[sideX] - rest[sideX])).toBeLessThan(0.6);
        expect(Math.abs(start[sideY] - rest[sideY])).toBeLessThan(0.6);
      });
    }

    for (const [id, origin] of [["submenu", "0% 0%"], ["submenu-right-to-left", "100% 0%"]] as const) {
      test(`${id}: it grows from the item beside it @interaction`, async ({ page }) => {
        await goto(page, `menu--${id}`);
        expect(await look(page, SUBMENU)).toMatchObject({ scale: 1, origin });
        // Beside its item, although the menu around it was still growing.
        const item = (await page.getByRole("menuitem", { name: "Move to" }).boundingBox())!;
        const panel = (await page.locator(SUBMENU).boundingBox())!;
        expect(panel.y).toBeCloseTo(item.y - 5, 0);
      });
    }

    test("a list as wide as its field grows from the middle, and its rows keep their height @interaction", async ({ page }) => {
      await goto(page, "combobox--open-many-options");
      await slow(page);
      const input = page.getByRole("combobox").first();
      await input.focus();
      await page.keyboard.press("ArrowDown");
      await expect.poll(() => look(page, LIST).then((l) => l.open)).toBe(true);
      const start = await look(page, LIST, 0);
      expect(start.scale).toBe(0.9);
      expect(start.origin).toMatch(/^[\d.]+px 0%$/);
      const row = () => page.getByRole("option").first().evaluate((el) => getComputedStyle(el).height);
      const small = await row();
      await page.evaluate(() => document.getAnimations().forEach((a) => a.finish()));
      expect(await row()).toBe(small);
    });
  });
}

test("a panel can be used while it opens: focus, a key and a press @interaction", async ({ page }) => {
  await goto(page, "popover--to-a-dialog");
  await slow(page, "20s");
  const button = page.locator("[data-psi-popover-trigger] button").first();
  if (await look(page, PANEL).then((l) => l.open)) await page.keyboard.press("Escape");
  await button.click();
  const at = await look(page, PANEL);
  expect(at.open).toBe(true);
  expect(at.opacity).toBeLessThan(0.5);
  expect(await page.evaluate((s) => document.querySelector(s)!.contains(document.activeElement), PANEL)).toBe(true);
  // A press outside closes it, halfway or not.
  await page.mouse.click(900, 700);
  await expect.poll(() => look(page, PANEL).then((l) => l.open)).toBe(false);
});

test.describe("closing", () => {
  test.beforeEach(() => chromiumOnly(NO_EXIT));

  const openPopover = async (page: Page, id = "popover--placement-bottom-start") => {
    await goto(page, id);
    const button = page.locator("[data-psi-popover-trigger] button").first();
    if (!(await look(page, PANEL).then((l) => l.open))) await button.click();
    await settled(page);
    return button;
  };

  test("it fades back to its corner, off the page for everyone at once, and leaves the top layer @interaction", async ({ page }) => {
    const button = await openPopover(page);
    await slow(page);
    const rest = await look(page, PANEL);
    await page.keyboard.press("Escape");
    await expect(button).toBeFocused();
    const mid = await look(page, PANEL, 2000);
    expect(mid).toMatchObject({ open: false, moving: true, display: "block", opacity: 0.5, scale: 0.95, origin: rest.origin });

    const seen = await page.evaluate((s) => {
      const panel = document.querySelector<HTMLElement>(s)!;
      const b = panel.getBoundingClientRect();
      const inside = panel.querySelector<HTMLElement>("button, a, input") ?? panel;
      inside.focus();
      return {
        overlay: getComputedStyle(panel).getPropertyValue("overlay"),
        underPointer: panel.contains(document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2)),
        takesFocus: panel.contains(document.activeElement),
      };
    }, PANEL);
    expect(seen).toEqual({ overlay: "auto", underPointer: false, takesFocus: false });

    await page.evaluate(() => document.getAnimations().forEach((a) => a.finish()));
    await expect.poll(() => page.locator(PANEL).first().evaluate((el) => [getComputedStyle(el).display, getComputedStyle(el).getPropertyValue("overlay")])).toEqual(["none", "none"]);
  });

  test("a screen reader no longer finds it @interaction", async ({ page }) => {
    chromiumOnly(TOOL.tree);
    await openPopover(page);
    await slow(page);
    const cdp = await page.context().newCDPSession(page);
    const dialogs = async () => {
      const { nodes } = await cdp.send("Accessibility.getFullAXTree");
      return nodes.filter((n) => !n.ignored && n.role?.value === "dialog").length;
    };
    expect(await dialogs()).toBe(1);
    await page.keyboard.press("Escape");
    expect((await look(page, PANEL)).moving).toBe(true);
    expect(await dialogs()).toBe(0);
  });

  test("closed halfway it turns back from where it is, and opened again it is open at once @interaction", async ({ page }) => {
    const button = await openPopover(page);
    await page.keyboard.press("Escape");
    await settled(page);
    await slow(page);
    await button.click();
    const half = await look(page, PANEL, 2000);
    expect(half).toMatchObject({ opacity: 0.5, scale: 0.95 });
    await page.keyboard.press("Escape");
    const back = await look(page, PANEL);
    expect(back.open).toBe(false);
    expect(back.scale).toBeCloseTo(0.95, 1);
    expect(back.opacity).toBeCloseTo(0.5, 1);

    await button.click();
    const again = await look(page, PANEL);
    expect(again).toMatchObject({ open: true, display: "block" });
    expect(again.scale).toBeGreaterThan(0.93);
    expect(await page.evaluate((s) => document.querySelector(s)!.contains(document.activeElement), PANEL)).toBe(true);
  });

  test("it closes quicker than it opened @interaction", async ({ page }) => {
    const button = await openPopover(page);
    const longest = () => page.locator(PANEL).first().evaluate((el) => Math.max(0, ...el.getAnimations().map((a) => Number(a.effect!.getComputedTiming().endTime))));
    await page.keyboard.press("Escape");
    const closing = await longest();
    await settled(page);
    await button.click();
    const opening = await longest();
    expect(closing).toBeGreaterThan(0);
    expect(closing).toBeLessThan(opening);
  });

  test("a press that dismisses a menu reaches what lies under the closing menu @interaction", async ({ page }) => {
    await goto(page, "menu--links");
    await slow(page);
    await page.evaluate(() => {
      const under = document.createElement("button");
      under.id = "under";
      under.style.cssText = "position: fixed; inset: 0; opacity: 0.01";
      under.onclick = () => { under.dataset.clicks = String(Number(under.dataset.clicks ?? 0) + 1); };
      document.getElementById("storybook-root")!.append(under);
    });
    const menu = (await page.locator(MENU).boundingBox())!;
    await page.mouse.click(900, 700);
    await expect.poll(() => look(page, MENU).then((l) => l.open)).toBe(false);
    expect((await look(page, MENU)).moving).toBe(true);
    await page.mouse.click(menu.x + menu.width / 2, menu.y + menu.height / 2);
    expect(Number(await page.locator("#under").getAttribute("data-clicks"))).toBe(2);
  });

  test("its submenu goes with it @interaction", async ({ page }) => {
    await goto(page, "menu--submenu");
    await slow(page);
    await page.getByRole("menuitem", { name: "Inbox" }).click();
    await expect.poll(() => page.locator("[data-psi-menu]:popover-open").count()).toBe(0);
  });

  test("the keys of a table go on at once: what is in a closing menu is no longer in its cell @interaction", async ({ page }) => {
    await page.goto("/iframe.html?id=data-table-grid--in-the-cells&globals=theme:light", { waitUntil: "networkidle" });
    await slow(page);
    await page.getByRole("button", { name: "More of a" }).focus();
    await page.keyboard.press("Enter");
    await page.keyboard.press("Escape");
    await expect(page.getByRole("button", { name: "More of a" })).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await expect(page.getByRole("button", { name: "More of b" })).toBeFocused();
  });

  test("a filtered list and a half-chosen period stay as they were while they fade @interaction", async ({ page }) => {
    await goto(page, "combobox--open-long-list");
    await slow(page);
    await page.getByRole("combobox").first().click();
    await page.keyboard.press("ArrowDown");
    const name = await page.locator(`${LIST} [role=option]`).nth(3).innerText();
    await page.getByRole("combobox").first().fill(name);
    await expect.poll(() => page.locator(`${LIST} [role=option]`).count()).toBeLessThan(5);
    const options = page.locator(`${LIST} [role=option]`);
    const few = await options.count();
    expect(few).toBeGreaterThan(0);
    const height = () => page.locator(LIST).evaluate((el) => (el as HTMLElement).offsetHeight);
    const before = await height();
    await page.keyboard.press("Enter");
    expect(await look(page, LIST)).toMatchObject({ open: false, moving: true });
    expect([await options.count(), await height()]).toEqual([few, before]);
    // Opened again it has them all.
    await page.keyboard.press("ArrowDown");
    await expect.poll(() => options.count()).toBeGreaterThan(few);

    await goto(page, "daterangepicker--default");
    await slow(page);
    await page.locator("[data-psi-date-open]").click();
    const words = () => page.locator(PANEL).innerText();
    await page.locator(`${PANEL} [data-date]`).nth(10).click();
    expect(await words()).toContain("Choose the end date");
    await page.keyboard.press("Escape");
    expect(await look(page, PANEL)).toMatchObject({ open: false, moving: true });
    expect(await words()).toContain("Choose the end date");
    expect(await words()).not.toContain("Choose the start date");
  });

  test("without its control it closes at once @interaction", async ({ page }) => {
    await openPopover(page);
    await slow(page);
    // As when the app takes the button away in the same step.
    await page.locator("[data-psi-popover-trigger]").first().evaluate((el) => (el.style.display = "none"));
    await page.keyboard.press("Escape");
    await expect.poll(() => look(page, PANEL)).toMatchObject({ open: false, moving: false, display: "none" });
  });
});

test("where the exit is not known, a closed panel is gone at once @interaction", async ({ page }) => {
  notIn(["chromium"], "Chromium knows it");
  await goto(page, "popover--placement-bottom-start");
  if (!(await look(page, PANEL).then((l) => l.open))) await page.locator("[data-psi-popover-trigger] button").first().click();
  await slow(page);
  await page.keyboard.press("Escape");
  await expect.poll(() => look(page, PANEL)).toMatchObject({ open: false, display: "none" });
});

test("with reduced motion a panel is there, then gone @interaction", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await goto(page, "popover--placement-bottom-start");
  // An app's own times on the root win over the zeroed ones.
  await slow(page);
  const button = page.locator("[data-psi-popover-trigger] button").first();
  if (await look(page, PANEL).then((l) => l.open)) {
    await page.keyboard.press("Escape");
    expect(await look(page, PANEL)).toMatchObject({ open: false, moving: false, display: "none" });
  }
  await button.click();
  expect(await look(page, PANEL)).toMatchObject({ open: true, moving: false, opacity: 1, scale: 1 });
});

test("a theme sets how much it grows @interaction", async ({ page }) => {
  await goto(page, "popover--placement-bottom-start");
  if (await look(page, PANEL).then((l) => l.open)) await page.keyboard.press("Escape");
  await settled(page);
  await page.addStyleTag({ content: ":root { --psi-popup-open-scale: 1; }" });
  await slow(page);
  await page.locator("[data-psi-popover-trigger] button").first().click();
  expect(await look(page, PANEL, 1000)).toMatchObject({ scale: 1, opacity: 0.25 });
});

test.describe("hints", () => {
  test("a hint moves less than a menu, and leaves the page when it has gone @interaction", async ({ page }) => {
    await goto(page, "tooltip--all-placements");
    await slow(page, "2s", "2s");
    await page.getByRole("button").first().hover();
    await expect(page.locator(HINT)).toHaveCount(1);
    expect((await look(page, HINT, 0)).scale).toBe(0.96);
    const trigger = page.getByRole("button").first();
    await expect(trigger).toHaveAttribute("aria-describedby", /.+/);
    await page.mouse.move(990, 790);
    await expect(trigger).not.toHaveAttribute("aria-describedby", /.+/);
    if (engine() === "chromium") expect((await look(page, HINT)).moving).toBe(true);
    await expect(page.locator(HINT)).toHaveCount(0);
  });

  test("from one hint to the next, the next is there at once and the last one is gone @interaction", async ({ page }) => {
    await goto(page, "tooltip--all-placements");
    await slow(page, "4s", "4s");
    const [first, second] = [page.getByRole("button").nth(0), page.getByRole("button").nth(1)];
    await first.focus();
    await expect(page.locator(HINT)).toHaveCount(1);
    await second.focus();
    await expect(page.locator(HINT)).toHaveCount(1);
    expect(await look(page, HINT)).toMatchObject({ open: true, moving: false, opacity: 1, scale: 1 });

    // After a pause the opening is played again.
    await second.blur();
    await page.waitForTimeout(600);
    await page.evaluate(() => document.getAnimations().forEach((a) => a.finish()));
    await expect(page.locator(HINT)).toHaveCount(0);
    await first.focus();
    expect((await look(page, HINT)).moving).toBe(true);
  });
});
