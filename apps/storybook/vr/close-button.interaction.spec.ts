import { test, expect } from "@playwright/test";
import type { Page } from "@playwright/test";

/** D176 — the X of a Banner, a Toast and a Dialog lines up with the padding, as
 * the icon or the text at the start does. No screenshots. */

const open = async (page: Page, id: string) => {
  await page.goto(`/iframe.html?id=${id}&globals=theme:light`, { waitUntil: "networkidle" });
  // Firefox calls the network idle before Storybook has drawn the story.
  await page.locator("[data-psi-banner], [data-psi-toast], dialog[open]").first().waitFor();
};

/** How far the drawn X is from the box's padding edge, and the button's own box. */
const corner = (page: Page, box: string) =>
  page.evaluate((box) => {
    const root = document.querySelector<HTMLElement>(box)!;
    const button = [...root.querySelectorAll("button")].find((b) => /^(dismiss|close)/i.test(b.ariaLabel ?? ""))!;
    const svg = button.querySelector("svg")!;
    // Its ends as drawn: Firefox counts the stroke in a line's own rectangle, the others do not.
    const el = svg.querySelector("line")!;
    const m = el.getScreenCTM()!;
    const xs = [el.x1, el.x2].map((x) => m.a * x.baseVal.value + m.e);
    const line = { left: Math.min(...xs), right: Math.max(...xs), top: m.d * Math.min(el.y1.baseVal.value, el.y2.baseVal.value) + m.f };
    const half = svg.getBoundingClientRect().width / 24; // half of the 2-unit stroke
    const css = getComputedStyle(root);
    const r = root.getBoundingClientRect();
    const b = button.getBoundingClientRect();
    const rtl = css.direction === "rtl";
    const border = parseFloat(css.borderTopWidth);
    const scroller = root.querySelector(":scope > div") ?? root;
    return {
      end: (rtl ? line.left - half - r.left : r.right - line.right - half) - border,
      top: line.top - half - r.top - border,
      size: [b.width, b.height],
      room: Math.min(b.top - r.top, b.left - r.left, r.right - b.right, r.bottom - b.bottom) - border,
      sideways: scroller.scrollWidth - scroller.clientWidth,
    };
  }, box);

const BANNER = "[data-psi-banner]";
const TOAST = "[data-psi-toast]";
const CASES: [id: string, box: string, end: number, top?: number][] = [
  ["feedback-banner--with-action-and-dismiss", BANNER, 16, 16],
  ["feedback-banner--narrow", BANNER, 16, 16],
  ["feedback-toast--with-dismiss", TOAST, 16],
  ["feedback-toast--with-action-and-dismiss", TOAST, 16],
  ["components-dialog--default", "dialog", 24, 24],
  ["components-dialog--no-title", "dialog", 24, 24],
  ["components-dialog--with-description", "dialog", 24, 24],
  ["components-dialog--drawer-inline-end", "dialog", 24, 24],
  ["components-dialog--drawer-inline-start", "dialog", 24, 24],
  ["components-dialog--drawer-long-content", "dialog", 24, 24],
];

/** How far the last button's label, and its box, are from the inside of the border. */
const ends = (page: Page, box: string) =>
  page.evaluate((box) => {
    const root = document.querySelector<HTMLElement>(box)!;
    const button = root.querySelector("button")!;
    const label = document.createRange();
    label.selectNodeContents(button);
    const css = getComputedStyle(root);
    const rtl = css.direction === "rtl";
    const r = root.getBoundingClientRect();
    const border = parseFloat(css.borderTopWidth);
    const from = (b: DOMRect) => (rtl ? b.left - r.left : r.right - b.right) - border;
    return { label: from(label.getBoundingClientRect()), box: from(button.getBoundingClientRect()) };
  }, box);

for (const dir of ["ltr", "rtl"]) {
  const openIn = async (page: Page, id: string) => {
    await open(page, id);
    await page.evaluate((dir) => {
      document.documentElement.dir = dir;
    }, dir);
  };

  test(`${dir}: a ghost action at the end of a Toast lines up by its label @interaction`, async ({ page }) => {
    await openIn(page, "feedback-toast--with-action");
    expect((await ends(page, TOAST)).label).toBeCloseTo(16, 0);
  });

  test(`${dir}: a filled action at the end of a Toast lines up by its box (D190) @interaction`, async ({ page }) => {
    await openIn(page, "feedback-toast--with-filled-action");
    expect((await ends(page, TOAST)).box).toBeCloseTo(16, 0);
  });

  test(`${dir}: Dialog's text close button lines up by its label (D190) @interaction`, async ({ page }) => {
    await openIn(page, "components-dialog--text-close-button");
    expect((await ends(page, "dialog")).label).toBeCloseTo(24, 0);
    // Without a title it is still at the end.
    await page.evaluate(() => document.querySelector("dialog h2")!.remove());
    expect((await ends(page, "dialog")).label).toBeCloseTo(24, 0);
  });
}

for (const dir of ["ltr", "rtl"]) {
  for (const [id, box, end, top] of CASES) {
    test(`${id}, ${dir}: the X lines up with the padding @interaction`, async ({ page }) => {
      await open(page, id);
      await page.evaluate((dir) => {
        document.documentElement.dir = dir;
      }, dir);
      // A drawer slides in: wait until nothing moves.
      await page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished.catch(() => {}))));
      const at = await corner(page, box);
      expect(Math.abs(at.end - end)).toBeLessThan(0.5);
      if (top !== undefined) expect(Math.abs(at.top - top)).toBeLessThan(0.5);
      expect(at.size).toEqual([32, 32]);
      expect(at.room).toBeGreaterThanOrEqual(4); // the focus ring: 2px out, 2px wide
      expect(at.sideways).toBeLessThanOrEqual(0);
    });
  }
}
