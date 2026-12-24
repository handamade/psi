import { test, expect } from "@playwright/test";
import type { Page } from "@playwright/test";

/** D189 — a NavBar in a window under 320px. A brand and two 32px buttons need
 * 237px at the 24px gap, so below that they ran past the edge. From 320px up
 * the bar is what it was. jsdom lays nothing out, so this measures it. */
const measure = async (page: Page, width: number, buttons = 2, box?: number) => {
  await page.setViewportSize({ width, height: 400 });
  await page.goto("/iframe.html?id=components-navbar--no-links&globals=theme:light", { waitUntil: "networkidle" });
  return page.locator("header").evaluate(async (header, { count, box }) => {
    // Out of the padding Storybook puts around a story, so the bar is as wide
    // as the window.
    document.body.style.cssText = "padding:0;margin:0";
    document.body.prepend(header);
    // Or as wide as a box in the window (D207).
    if (box !== undefined) {
      const pane = document.createElement("div");
      pane.style.width = `${box}px`;
      header.replaceWith(pane);
      pane.append(header);
    }
    const inner = header.firstElementChild!;
    const actions = inner.lastElementChild!;
    // The story's one text button, replaced by square 32px ones.
    actions.replaceChildren(
      ...Array.from({ length: count }, () => {
        const b = document.createElement("button");
        b.style.cssText = "inline-size:32px;block-size:32px;padding:0;border:0;flex:none";
        return b;
      }),
    );
    // An observer answers in the first frame, and the bar changes in the next.
    for (let i = 0; i < 4; i++) await new Promise(requestAnimationFrame);
    const bar = header.getBoundingClientRect();
    const boxes = [...actions.children].map((b) => b.getBoundingClientRect());
    const pad = parseFloat(getComputedStyle(inner).paddingInlineEnd);
    return {
      width: bar.width,
      gap: getComputedStyle(inner).columnGap,
      height: inner.getBoundingClientRect().height,
      rows: new Set(boxes.map((b) => b.top)).size,
      past: Math.max(...boxes.map((b) => b.right)) - (bar.right - pad),
      above: Math.min(...boxes.map((b) => b.top)) - bar.top,
      below: bar.bottom - Math.max(...boxes.map((b) => b.bottom)),
    };
  }, { count: buttons, box });
};

test("from 320px up the bar is one row at its own height @interaction", async ({ page }) => {
  // Six buttons do not fit at 320: they still do not wrap there.
  for (const [width, buttons] of [[320, 2], [321, 2], [800, 2], [320, 6]]) {
    const m = await measure(page, width, buttons);
    expect(m.width).toBe(width);
    expect(m.gap, `${width}`).toBe("24px");
    expect(m.height, `${width}`).toBe(64);
    expect(m.rows, `${width}`).toBe(1);
  }
});

test("under 320px the gap shrinks, and the actions wrap and stay inside the bar @interaction", async ({ page }) => {
  const near = await measure(page, 319);
  expect([near.gap, near.height, near.rows]).toEqual(["8px", 64, 1]);
  for (const width of [220, 160, 120]) {
    const m = await measure(page, width);
    expect(m.past, `${width}: past the padding`).toBeLessThanOrEqual(0);
    expect(m.above, `${width}: above`).toBeGreaterThanOrEqual(0);
    expect(m.below, `${width}: below`).toBeGreaterThanOrEqual(0);
  }
  expect((await measure(page, 120)).rows).toBe(2);
});

test("a bar under 320px wide in a wide window does the same, and one of 320px does not (D207) @interaction", async ({ page }) => {
  // 144px: the least that holds the brand and one button beside a wide window's gutters.
  for (const width of [220, 160, 144]) {
    const m = await measure(page, 1000, 2, width);
    expect(m.width).toBe(width);
    expect(m.past, `${width}: past the padding`).toBeLessThanOrEqual(0);
    expect(m.above, `${width}: above`).toBeGreaterThanOrEqual(0);
    expect(m.below, `${width}: below`).toBeGreaterThanOrEqual(0);
  }
  expect((await measure(page, 1000, 2, 144)).rows).toBe(2);
  const whole = await measure(page, 1000, 6, 320);
  expect([whole.gap, whole.height, whole.rows]).toEqual(["24px", 64, 1]);
});

test("a bar that crosses 320px in a wide window raises no ResizeObserver error (D207) @interaction", async ({ page }) => {
  await measure(page, 1000, 4, 330);
  const errors = await page.evaluate(async () => {
    const seen: string[] = [];
    addEventListener("error", (e) => seen.push(e.message));
    const pane = document.querySelector("header")!.parentElement!;
    for (const width of [200, 330, 200]) {
      pane.style.width = `${width}px`;
      for (let i = 0; i < 4; i++) await new Promise(requestAnimationFrame);
    }
    return seen;
  });
  expect(errors).toEqual([]);
  expect(await page.locator("header").getAttribute("data-psi-small")).not.toBeNull();
});
