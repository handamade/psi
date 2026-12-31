import { test, expect } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";
import { belowAnchorFloor } from "./below-anchor-floor.js";
import { settled } from "./settled";

/** D105, D186 — what jsdom cannot see of a tooltip: geometry, the top layer,
 * and the order in which a real browser handles Escape. */

const story = (id: string) => `/iframe.html?id=components-tooltip--${id}&globals=theme:light`;
const open = (page: Page, id: string) => page.goto(story(id), { waitUntil: "networkidle" });

/** The painted bubble. The `role="tooltip"` box is 4px larger on every side. */
const bubble = (page: Page) => page.locator('[role="tooltip"] > *');
const box = async (locator: Locator) => {
  await settled(locator.page());
  const b = (await locator.boundingBox())!;
  return { ...b, right: b.x + b.width, bottom: b.y + b.height, midX: b.x + b.width / 2, midY: b.y + b.height / 2 };
};
/** Whether the pixel in the middle of the bubble is the bubble's. */
const painted = async (page: Page) => {
  await settled(page);
  return bubble(page).evaluate((el) => {
    const b = el.getBoundingClientRect();
    return el.contains(document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2));
  });
};

for (const floor of ["with CSS anchors", "without CSS anchors, stylesheet included"]) {
  test.describe(floor, () => {
    let switchedOff = () => 1;
    test.beforeEach(async ({ page }) => {
      if (floor.startsWith("without")) switchedOff = await belowAnchorFloor(page);
    });
    test.afterEach(() => expect(switchedOff()).toBeGreaterThan(0));

    for (const placement of ["top", "bottom", "left", "right"] as const) {
      test(`a ${placement} tooltip is centred 4px from its trigger and stays open with the pointer on it @interaction`, async ({ page }) => {
        await open(page, placement);
        const trigger = page.getByRole("button", { name: "Hover me" });
        await trigger.hover();
        await expect(bubble(page)).toBeVisible();
        const t = await box(trigger);
        const b = await box(bubble(page));
        const gap = { top: t.y - b.bottom, bottom: b.y - t.bottom, left: t.x - b.right, right: b.x - t.right }[placement];
        expect(gap).toBeCloseTo(4, 0);
        if (placement === "top" || placement === "bottom") expect(b.midX).toBeCloseTo(t.midX, 0);
        else expect(b.midY).toBeCloseTo(t.midY, 0);

        await page.mouse.move(b.midX, b.midY, { steps: 12 });
        await page.waitForTimeout(300);
        await expect(bubble(page)).toBeVisible();

        await page.mouse.move(5, 5, { steps: 4 });
        await expect(bubble(page)).toBeHidden();
      });
    }

    test("a box that scrolls does not cut it @interaction", async ({ page }) => {
      await open(page, "in-a-scrolling-box");
      await page.getByRole("button").hover();
      await expect(bubble(page)).toBeVisible();
      const scroller = await box(page.getByTestId("scroller"));
      expect((await box(bubble(page))).bottom).toBeLessThanOrEqual(scroller.y);
      expect(await painted(page)).toBe(true);
    });

    test("in the window's corner a long hint wraps at 280px, flips below and stays inside; the pointer still reaches it @interaction", async ({ page }) => {
      await open(page, "long-text-near-an-edge");
      const trigger = page.getByRole("button");
      await trigger.hover();
      await expect(bubble(page)).toBeVisible();
      const t = await box(trigger);
      const b = await box(bubble(page));
      // At rest its style says so too: Firefox kept the first frame's.
      expect(await page.getByRole("tooltip").evaluate((el) => { const { opacity, scale } = getComputedStyle(el); return { opacity, scale }; })).toEqual({ opacity: "1", scale: "none" });
      expect(b.width).toBeCloseTo(280, 0);
      expect(b.height).toBeGreaterThan(24);
      expect(b.x).toBeCloseTo(4, 0);
      expect(b.y - t.bottom).toBeCloseTo(4, 0);
      expect(await painted(page)).toBe(true);

      // D105 on the side it flipped to, which no placement name says.
      await page.mouse.move(t.midX, b.midY, { steps: 12 });
      await page.waitForTimeout(300);
      await expect(bubble(page)).toBeVisible();
    });

    test("start and end mirror in right to left; left does not @interaction", async ({ page }) => {
      await open(page, "right-to-left");
      for (const [name, side] of [["start", "right"], ["end", "left"], ["left", "left"]] as const) {
        const trigger = page.getByRole("button", { name, exact: true });
        await trigger.hover();
        await expect(bubble(page)).toBeVisible();
        const t = await box(trigger);
        const b = await box(bubble(page));
        if (side === "right") expect(b.x, name).toBeGreaterThanOrEqual(t.right);
        else expect(b.right, name).toBeLessThanOrEqual(t.x);
        await page.mouse.move(5, 5);
        await expect(bubble(page)).toBeHidden();
      }
    });

    test("taller than the room above and below, it fills the larger side and scrolls, and is no tab stop @interaction", async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 96 });
      await open(page, "long-text-near-an-edge");
      // Somewhere to go: with one tab stop, Playwright's Firefox stays on it.
      await page.evaluate(() => document.body.append(document.createElement("button")));
      await page.keyboard.press("Tab");
      await expect(bubble(page)).toBeVisible();
      const b = await box(bubble(page));
      expect(b.bottom).toBeLessThanOrEqual(96);
      // It can be read to the end: the scroll stays where it was put.
      const end = await bubble(page).evaluate((el) => {
        el.scrollTop = 1000;
        return el.scrollTop;
      });
      expect(end).toBeGreaterThan(0);
      await page.waitForTimeout(100);
      expect(await bubble(page).evaluate((el) => el.scrollTop)).toBe(end);
      // Also when it is placed again.
      await page.evaluate(() => window.dispatchEvent(new Event("resize")));
      expect(await bubble(page).evaluate((el) => el.scrollTop)).toBe(end);
      await page.keyboard.press("Tab");
      await expect(bubble(page)).toBeHidden();
      expect(await page.evaluate(() => document.activeElement?.closest('[role="tooltip"]') === null)).toBe(true);
    });
  });
}

for (const floor of ["with CSS anchors", "without CSS anchors"]) {
  test(`${floor}, a side hint that fits nowhere goes above or below its trigger, never over it @interaction`, async ({ page }) => {
    if (floor.startsWith("without")) await belowAnchorFloor(page);
    await page.setViewportSize({ width: 320, height: 256 });
    await open(page, "long-text-beside");
    const trigger = page.getByRole("button");
    await trigger.focus();
    await expect(bubble(page)).toBeVisible();
    const t = await box(trigger);
    const b = await box(bubble(page));
    expect(b.bottom <= t.y || b.y >= t.bottom).toBe(true);
    expect(b.y).toBeGreaterThanOrEqual(0);
    expect(b.bottom).toBeLessThanOrEqual(256);
    expect(await bubble(page).evaluate((el) => el.scrollHeight > el.clientHeight)).toBe(true);
  });
}

test("a click on the hint does not move focus into it @interaction", async ({ page }) => {
  await open(page, "in-a-dialog");
  await page.getByRole("button", { name: "Rate" }).hover();
  await bubble(page).click();
  await expect(bubble(page)).toBeVisible();
  expect(await page.evaluate(() => document.activeElement?.closest('[role="tooltip"]') === null)).toBe(true);
});

test("by keyboard alone: Tab shows it, Escape hides it and keeps focus, Tab moves on @interaction", async ({ page }) => {
  await open(page, "all-placements");
  const first = page.getByRole("button", { name: "Top" });
  await page.keyboard.press("Tab");
  await expect(first).toBeFocused();
  await expect(page.getByRole("tooltip")).toHaveText("Top");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("tooltip")).toBeHidden();
  await expect(first).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Bottom" })).toBeFocused();
  await expect(page.getByRole("tooltip")).toHaveText("Bottom");
});

test("in a Dialog the first Escape hides the tooltip and the next closes the Dialog @interaction", async ({ page }) => {
  await open(page, "in-a-dialog");
  const dialog = page.getByRole("dialog");
  const trigger = page.getByRole("button", { name: "Rate" });
  await trigger.focus();
  await expect(bubble(page)).toBeVisible();
  expect(await painted(page)).toBe(true);
  // The trigger's own description stays, and the hint joins it.
  await expect(trigger).toHaveAccessibleDescription(/^Rates change at midnight\. The exchange rate/);
  await page.keyboard.press("Escape");
  await expect(bubble(page)).toBeHidden();
  await expect(dialog).toBeVisible();
  await expect(trigger).toBeFocused();
  await expect(trigger).toHaveAccessibleDescription("Rates change at midnight.");
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
});

test("in a Dialog the first Escape hides a PointTooltip and the next closes the Dialog @interaction", async ({ page }) => {
  await open(page, "in-a-dialog");
  await page.getByRole("group", { name: "Plot" }).focus();
  await expect(page.getByTestId("point")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("point")).toBeHidden();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
});

test("on a menu's trigger it keeps the menu's ARIA, and one Escape closes the open menu @interaction", async ({ page }) => {
  await open(page, "on-a-menu-trigger");
  const trigger = page.getByRole("button", { name: "Actions" });
  await expect(trigger).toHaveAttribute("aria-haspopup", "menu");
  await expect(trigger).toHaveAttribute("aria-expanded", "false");
  await trigger.click();
  await expect(page.getByRole("menu")).toBeVisible();
  await expect(trigger).toHaveAttribute("aria-expanded", "true");
  // Off and on again: the hint shows over the open menu, and closes nothing.
  await page.mouse.move(5, 5);
  await trigger.hover();
  await expect(page.getByRole("tooltip")).toBeVisible();
  await expect(page.getByRole("menu")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("menu")).toBeHidden();
  // Focus is back on the trigger, which shows its hint, as any focus does.
  await expect(trigger).toBeFocused();
});

test("a PointTooltip stays inside its plot when the plot gets narrower with no render @interaction", async ({ page }) => {
  await open(page, "at-a-point");
  const tip = page.locator("[data-placement]").first();
  const plot = tip.locator("..");
  await plot.evaluate((el) => { el.style.inlineSize = "170px"; });
  await expect
    .poll(async () => (await box(tip)).right - (await box(plot)).right)
    .toBeLessThanOrEqual(0.5);
});

for (const floor of ["with CSS anchors", "without CSS anchors"]) {
  test(`${floor}, a trigger scrolled out of its box takes the hint with it @interaction`, async ({ page }) => {
    if (floor.startsWith("without")) await belowAnchorFloor(page);
    await open(page, "in-a-scrolling-box");
    await page.getByRole("button").focus();
    await expect(bubble(page)).toBeVisible();
    await page.getByTestId("scroller").evaluate((el) => { el.scrollTop = 100; });
    await expect(bubble(page)).toHaveCount(0);
  });
}
