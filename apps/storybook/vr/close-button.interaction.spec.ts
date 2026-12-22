import { test, expect } from "@playwright/test";
import type { Page } from "@playwright/test";

/** D176 — the X of a Banner, a Toast and a Dialog lines up with the padding, as
 * the icon or the text at the start does. No screenshots. */

const open = (page: Page, id: string) =>
  page.goto(`/iframe.html?id=${id}&globals=theme:light`, { waitUntil: "networkidle" });

/** How far the drawn X is from the box's padding edge, and the button's own box. */
const corner = (page: Page, box: string) =>
  page.evaluate((box) => {
    const root = document.querySelector<HTMLElement>(box)!;
    const button = [...root.querySelectorAll("button")].find((b) => /^(dismiss|close)/i.test(b.ariaLabel ?? ""))!;
    const svg = button.querySelector("svg")!;
    const line = svg.querySelector("line")!.getBoundingClientRect();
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

test("a ghost action at the end of a Toast lines up by its label, any other stays @interaction", async ({ page }) => {
  await open(page, "feedback-toast--with-action");
  const ends = (variant: string) =>
    page.evaluate((variant) => {
      const toast = document.querySelector("[data-psi-toast]")!;
      const button = toast.querySelector("button")!;
      button.setAttribute("data-variant", variant);
      const label = document.createRange();
      label.selectNodeContents(button);
      const edge = toast.getBoundingClientRect().right - 1;
      return { label: edge - label.getBoundingClientRect().right, box: edge - button.getBoundingClientRect().right };
    }, variant);
  expect((await ends("ghost")).label).toBeCloseTo(16, 0);
  expect((await ends("neutral")).box).toBeCloseTo(28, 0);
});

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
