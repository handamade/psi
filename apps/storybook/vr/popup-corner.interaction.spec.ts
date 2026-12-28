import { test, expect, type Page } from "@playwright/test";
import { belowAnchorFloor } from "./below-anchor-floor.js";
import { settled } from "./settled";

/** D211 — Menu's and Combobox's lists at a corner: from the reading direction of
 * their own part of the page, flipped above when there is no room below, and
 * inside the window at its side, with CSS anchors and without. */

const WINDOW = { width: 700, height: 500 };

const LISTS = {
  Combobox: {
    id: "components-combobox--default",
    popup: "[data-psi-combobox-popup]",
    anchor: "[data-psi-combobox]",
    gap: { block: 4, inline: 0 },
    show: async (page: Page) => {
      await page.getByRole("combobox").focus();
      await page.keyboard.press("ArrowDown");
    },
  },
  Menu: {
    id: "components-menu--default",
    popup: '[role="menu"]',
    // The trigger's wrapper, which the list is anchored to.
    anchor: "#storybook-root :has(> button)",
    gap: { block: 4, inline: 4 },
    // The story holds it open; a resize places it anew.
    show: async (page: Page) => page.evaluate(() => window.dispatchEvent(new Event("resize"))),
  },
};

type At = { top?: number; bottom?: number; left?: number; right?: number };

/** Puts the anchor at a place in the window, in a part of the page that reads
 * `dir` while the page itself reads left to right, and opens the list. */
async function openAt(page: Page, name: keyof typeof LISTS, dir: "ltr" | "rtl", at: At) {
  const list = LISTS[name];
  await page.setViewportSize(WINDOW);
  await page.emulateMedia({ reducedMotion: "reduce" });
  // From the start: Menu's story opens at once, and Firefox reads the direction then.
  await page.addInitScript((dir) => {
    document.addEventListener("DOMContentLoaded", () => document.getElementById("storybook-root")!.setAttribute("dir", dir));
  }, dir);
  await page.goto(`/iframe.html?id=${list.id}&globals=theme:light`, { waitUntil: "networkidle" });
  const popup = page.locator(list.popup).first();
  await page.locator("#storybook-root").evaluate(
    (_root, { at, anchor }) => {
      const el = document.querySelector<HTMLElement>(anchor)!;
      const edges = Object.entries(at).map(([edge, px]) => `${edge}: ${px}px`);
      el.style.cssText += `; position: fixed; inline-size: 100px; ${edges.join("; ")}`;
    },
    { at, anchor: list.anchor },
  );
  await list.show(page);
  await expect.poll(() => popup.evaluate((el) => el.matches(":popover-open"))).toBe(true);
  await settled(page);
  // The element's own corner, not its shadow's.
  const [a, p] = await Promise.all([page.locator(list.anchor).first().boundingBox(), popup.boundingBox()]);
  return { a: a!, p: p!, gap: list.gap };
}

for (const floor of ["with", "without"] as const) {
  for (const name of Object.keys(LISTS) as (keyof typeof LISTS)[]) {
    for (const dir of ["ltr", "rtl"] as const) {
      test(`${floor} CSS anchors, ${name}'s list hangs from its own part's corner, ${dir} @interaction`, async ({ page }) => {
        const switchedOff = floor === "without" ? await belowAnchorFloor(page) : () => 1;
        const { a, p, gap } = await openAt(page, name, dir, { top: 40, left: 300 });
        expect(switchedOff()).toBeGreaterThan(0);
        // Wider than its anchor, or the two corners could not be told apart.
        expect(p.width).toBeGreaterThan(a.width + 10);
        expect(p.y - (a.y + a.height)).toBeCloseTo(gap.block, 0);
        if (dir === "ltr") expect(p.x - a.x).toBeCloseTo(gap.inline, 0);
        else expect(a.x + a.width - (p.x + p.width)).toBeCloseTo(gap.inline, 0);
      });

      test(`${floor} CSS anchors, ${name}'s list opens above at the foot of the window, ${dir} @interaction`, async ({ page }) => {
        if (floor === "without") await belowAnchorFloor(page);
        const { a, p, gap } = await openAt(page, name, dir, { bottom: 10, left: 300 });
        expect(a.y - (p.y + p.height)).toBeCloseTo(gap.block, 0);
        expect(p.y).toBeGreaterThanOrEqual(0);
      });

      test(`${floor} CSS anchors, ${name}'s list stays inside the window at its side, ${dir} @interaction`, async ({ page }) => {
        if (floor === "without") await belowAnchorFloor(page);
        const { a, p } = await openAt(page, name, dir, dir === "ltr" ? { top: 40, right: 2 } : { top: 40, left: 2 });
        expect(p.x).toBeGreaterThanOrEqual(0);
        expect(p.x + p.width).toBeLessThanOrEqual(WINDOW.width);
        expect(p.y).toBeGreaterThanOrEqual(a.y + a.height);
      });
    }
  }
}
