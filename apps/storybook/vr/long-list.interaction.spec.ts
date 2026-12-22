import { test, expect } from "@playwright/test";
import type { Page } from "@playwright/test";

/** D176 — LongList in an alert: one item and a button, by keyboard, with the
 * layout that jsdom does not have. No screenshots. */

const ALERT = "feedback-inlinealert--with-long-list";
const open = (page: Page, id: string) =>
  page.goto(`/iframe.html?id=${id}&globals=theme:light`, { waitUntil: "networkidle" });

const more = (page: Page) => page.getByRole("button", { name: "Show 17 more" });
const less = (page: Page) => page.getByRole("button", { name: "Show less" });
const items = (page: Page) => page.getByRole("listitem");
const region = (page: Page) => page.getByRole("region", { name: "Numbers that were not added" });

const width = (page: Page, px: number) =>
  page.evaluate((px) => {
    const wrap = document.querySelector<HTMLElement>("[data-psi-inline-alert]")!.parentElement!;
    wrap.style.maxWidth = "none";
    wrap.style.width = `${px}px`;
  }, px);

/** Where the first letter of each part starts, and the boxes around them. */
const layout = (page: Page) =>
  page.evaluate(() => {
    const start = (e: Element) => {
      const walk = document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
      const range = document.createRange();
      range.setStart(walk.nextNode()!, 0);
      range.setEnd(range.startContainer, 1);
      return range.getBoundingClientRect().left;
    };
    const list = document.querySelector("[data-psi-long-list]")!;
    const li = list.querySelectorAll("li");
    const p = list.previousElementSibling!;
    const button = list.querySelector("button")!;
    const alert = document.querySelector("[data-psi-inline-alert]")!;
    const r = (e: Element) => e.getBoundingClientRect();
    return {
      starts: [start(p), start(li[0]), start(button)],
      aboveItem: r(li[0]).top - r(p).bottom,
      item: r(li[0]).top,
      box: r(list.firstElementChild!).height,
      belowItems: r(button).top - r(list.firstElementChild!).bottom,
      end: r(alert).right - r(button).right,
      over: alert.scrollWidth - alert.clientWidth,
    };
  });

for (const px of [800, 360]) {
  test(`at ${px}px: opens and closes by keyboard, in line with the text @interaction`, async ({ page }) => {
    await open(page, ALERT);
    await width(page, px);
    await expect(items(page)).toHaveCount(1);
    await expect(region(page)).toHaveCount(0);
    const closed = await layout(page);
    for (const start of closed.starts) expect(Math.abs(start - closed.starts[0])).toBeLessThan(0.5);
    expect(closed.aboveItem).toBeCloseTo(8, 0);

    // The first stop: closed, the box is not one.
    await page.keyboard.press("Tab");
    await expect(more(page)).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(items(page)).toHaveCount(18);
    await expect(less(page)).toBeFocused();
    await expect(less(page)).toHaveAttribute("aria-expanded", "true");
    const opened = await layout(page);
    expect(opened.box).toBeCloseTo(320, 0);
    expect(opened.item).toBeCloseTo(closed.item, 1); // nothing above moved
    expect(opened.belowItems).toBeCloseTo(closed.belowItems, 1);
    expect(opened.over).toBeLessThanOrEqual(0);
    expect(opened.end).toBeGreaterThan(0);

    // The edge cuts an item, so it shows that there are more.
    const cut = await region(page).evaluate((box) => {
      const edge = box.getBoundingClientRect().bottom;
      return [...box.querySelectorAll("li")].map((li) => edge - li.getBoundingClientRect().top).find((seen, i, all) => seen > 0 && (all[i + 1] ?? 0) <= 0);
    });
    const height = await items(page).first().evaluate((e) => e.getBoundingClientRect().height);
    expect(cut).toBeGreaterThan(7);
    expect(cut).toBeLessThan(height - 4);

    // The box scrolls, so now it is a stop, before the button.
    await page.keyboard.press("Shift+Tab");
    await expect(region(page)).toBeFocused();
    await page.keyboard.press("End");
    await expect.poll(() => region(page).evaluate((e) => e.scrollTop)).toBeGreaterThan(0);
    await page.keyboard.press("Tab");
    await page.keyboard.press("Space");
    await expect(items(page)).toHaveCount(1);
    await expect(more(page)).toBeFocused();
    await expect(more(page)).toHaveAttribute("aria-expanded", "false");
    await expect(region(page)).toHaveCount(0);
    expect(await layout(page)).toEqual(closed);
  });
}

test("a list that is open but fits is not a tab stop @interaction", async ({ page }) => {
  await open(page, "components-longlist--collapsed");
  await page.getByRole("button", { name: "Show 5 more" }).click();
  await expect(items(page)).toHaveCount(6);
  await expect(page.getByRole("list", { name: "Changed offices" })).toBeVisible();
  await expect(page.locator("[tabindex='0']")).toHaveCount(0);
});

test("two items show both, with no button @interaction", async ({ page }) => {
  await open(page, "components-longlist--two");
  await expect(items(page)).toHaveCount(2);
  await expect(page.getByRole("button")).toHaveCount(0);
});

test("closing keeps the button in view @interaction", async ({ page }) => {
  await page.setViewportSize({ width: 800, height: 260 });
  await open(page, ALERT);
  await page.evaluate(() => {
    document.body.style.paddingBottom = "1000px";
  });
  await more(page).click();
  // Read to the end: only the button is left at the top of the window.
  await less(page).evaluate((e) => window.scrollBy(0, e.getBoundingClientRect().top - 4));
  await less(page).press("Enter");
  await expect(more(page)).toBeInViewport({ ratio: 1 });
});

test("right to left, the words still start where the text does @interaction", async ({ page }) => {
  await open(page, ALERT);
  const ends = await page.evaluate(() => {
    document.documentElement.dir = "rtl";
    const list = document.querySelector("[data-psi-long-list]")!;
    const button = list.querySelector("button")!;
    const pad = parseFloat(getComputedStyle(button).paddingInlineStart);
    return [list.previousElementSibling!.getBoundingClientRect().right, button.getBoundingClientRect().right - pad];
  });
  expect(ends[1]).toBeCloseTo(ends[0], 0);
});
