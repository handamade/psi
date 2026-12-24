import { test, expect } from "@playwright/test";
import type { Page } from "@playwright/test";

/** D127 — Pagination's arrows hold still, and it fits a phone.
 *
 * jsdom does no layout, so none of this is visible to the unit tests. Before
 * D127, a 100-page pager showed 5, 6 or 7 slots of three widths, and Next's
 * left edge moved between 251px and 361px as the page changed; the widest
 * form overflowed a 320px screen by 73px; and a pager wider than its
 * container squeezed its 32px arrows to 16px. No screenshots. */

const story = (args: string) =>
  `/iframe.html?id=data-pagination--hundred-pages&globals=theme:light&args=${args}`;

interface Pager { prevLeft: number; nextLeft: number; width: number; arrows: number[]; slots: number }
const measure = (page: Page): Promise<Pager> =>
  page.locator("#storybook-root nav").evaluate((nav) => {
    // The live region (D182) is a child too, out of the flow and not drawn.
    const shown = [...nav.children].filter(
      (el) => getComputedStyle(el).display !== "none" && getComputedStyle(el).position !== "absolute",
    );
    const prev = shown[0].getBoundingClientRect();
    const next = shown[shown.length - 1].getBoundingClientRect();
    return {
      prevLeft: prev.left,
      nextLeft: next.left,
      width: next.right - prev.left,
      arrows: [prev.width, next.width],
      slots: shown.length - 2,
    };
  });

const PAGES = [1, 2, 3, 4, 5, 50, 96, 97, 98, 99, 100];

test("Previous and Next hold still on every page of 100 @interaction", async ({ page }) => {
  const seen: Pager[] = [];
  for (const n of PAGES) {
    await page.goto(story(`page:${n}`), { waitUntil: "networkidle" });
    seen.push(await measure(page));
  }
  for (const m of seen) {
    expect(m.slots).toBe(7);
    expect(m.prevLeft).toBe(seen[0].prevLeft);
    expect(m.nextLeft).toBe(seen[0].nextLeft);
    expect(m.arrows).toEqual([32, 32]);
  }
});

test("the compact form holds still and fits a 320px screen @interaction", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  const seen: Pager[] = [];
  for (const n of PAGES) {
    await page.goto(story(`page:${n}`), { waitUntil: "networkidle" });
    seen.push(await measure(page));
  }
  for (const m of seen) {
    expect(m.slots).toBe(5);
    expect(m.nextLeft).toBe(seen[0].nextLeft);
    expect(m.arrows).toEqual([32, 32]);
    // A 320px screen with 16px gutters leaves 288px.
    expect(m.width).toBeLessThanOrEqual(288);
  }
});

/* D200 — the range, the ends, the field and a page that takes a moment. */
const parts = (page: Page, id: string, extra = "") =>
  page.goto(`/iframe.html?id=data-pagination--${id}&globals=theme:light${extra}`, { waitUntil: "networkidle" });

test("every part of a pager is one height @interaction", async ({ page }) => {
  for (const [id, height] of [["hundred-pages", 32], ["all-parts", 32], ["all-parts-size-40", 40]] as const) {
    await parts(page, id);
    const heights = await page.locator("#storybook-root nav :is(button, input)").evaluateAll((els) => els.map((e) => e.getBoundingClientRect().height));
    expect(heights.length).toBeGreaterThan(5);
    for (const h of heights) expect(h, id).toBe(height);
    const slots = await page.locator("#storybook-root nav button[data-only], #storybook-root nav button[aria-current]").evaluateAll((els) => els.map((e) => e.getBoundingClientRect().width));
    for (const w of slots) expect(w, id).toBeGreaterThanOrEqual(height);
  }
});

test("the arrows hold still after a range that grows @interaction", async ({ page }) => {
  await parts(page, "with-range");
  const left = () => page.getByRole("button", { name: "Previous page" }).evaluate((b) => b.getBoundingClientRect().left);
  const range = page.locator("[data-widest]");
  await expect(range).toHaveText("101–150 of 1,234");
  const at = await left();
  for (const [n, text] of [["1", "1–50 of 1,234"], ["25", "1,201–1,234 of 1,234"]] as const) {
    await page.getByRole("button", { name: n, exact: true }).click();
    await expect(range).toHaveText(text);
    expect(await left()).toBe(at);
  }
});

test("a phone gives the range and the field a line each, and no ends @interaction", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await parts(page, "all-parts");
  await expect(page.getByRole("button", { name: "First page" })).toBeHidden();
  const m = await page.evaluate(() => {
    const top = (el: Element) => el.getBoundingClientRect().top;
    const nav = document.querySelector("#storybook-root nav")!;
    return {
      range: top(nav.querySelector("[data-widest]")!),
      arrow: top(nav.querySelector('[aria-label="Previous page"]')!),
      next: top(nav.querySelector('[aria-label="Next page"]')!),
      field: top(nav.querySelector("input")!),
      wide: document.documentElement.scrollWidth - innerWidth,
    };
  });
  expect(m.range).toBeLessThan(m.arrow);
  expect(m.next).toBe(m.arrow);
  expect(m.field).toBeGreaterThan(m.arrow);
  expect(m.wide).toBe(0);
});

test("a full pager wraps where it does not fit, with its numbers on one line @interaction", async ({ page }) => {
  for (const id of ["all-parts", "all-parts-size-40"]) {
    for (const width of [561, 600, 768, 1000]) {
      await page.setViewportSize({ width, height: 640 });
      await parts(page, id);
      const m = await page.evaluate(() => {
        const nav = document.querySelector("#storybook-root nav")!;
        const box = nav.getBoundingClientRect();
        const tops = [...nav.querySelectorAll("button")].slice(0, -1).filter((b) => b.offsetWidth).map((b) => b.getBoundingClientRect().top);
        return {
          wide: document.documentElement.scrollWidth - innerWidth,
          past: [...nav.querySelectorAll("button, input")].filter((e) => e.getBoundingClientRect().right > box.right + 0.5).length,
          lines: new Set(tops).size,
        };
      });
      expect(m, `${id} at ${width}`).toEqual({ wide: 0, past: 0, lines: 1 });
    }
  }
});

test("a typed page and a page that takes a moment: one request, focus kept, then on to the last page @interaction", async ({ page }) => {
  await parts(page, "loading");
  const next = page.getByRole("button", { name: "Next page" });
  const at = () => next.evaluate((b) => b.getBoundingClientRect().left);
  const before = await at();
  await next.focus();
  await page.keyboard.press("Enter");
  await expect(next).toHaveAccessibleDescription("In progress");
  await page.keyboard.press("Enter");
  await expect(next).toBeFocused();
  expect(await at()).toBe(before);
  const others = await page.locator('#storybook-root nav button[aria-disabled="true"]').evaluateAll((els) => els.map((e) => getComputedStyle(e).opacity));
  expect(others.length).toBeGreaterThan(5);
  for (const o of others) expect(o).toBe("1");
  await expect(page.getByRole("button", { name: "25", exact: true })).toBeFocused();
  await expect(next).toBeDisabled();

  const field = page.getByRole("textbox", { name: "Go to page" });
  await field.fill("7");
  await field.press("Enter");
  await expect(page.getByRole("button", { name: "7", exact: true })).toHaveAttribute("aria-current", "page");
  await expect(field).toBeFocused();
  await expect(field).toHaveValue("");
});

test("CursorPagination waits too, and moves focus on when the last page is there @interaction", async ({ page }) => {
  await page.goto("/iframe.html?id=data-cursorpagination--loading&globals=theme:light", { waitUntil: "networkidle" });
  const next = page.getByRole("button", { name: "Next" });
  const width = () => next.evaluate((b) => b.getBoundingClientRect().width);
  const before = await width();
  await next.focus();
  await page.keyboard.press("Enter");
  await expect(next).toHaveAccessibleDescription("In progress");
  await expect(next).toBeFocused();
  expect(await width()).toBe(before);
  await expect(page.getByRole("button", { name: "Previous" })).toBeFocused();
  await expect(page.locator("[data-psi-pagination-status]")).toHaveText("Page 3");
});
