import { test, expect } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";

/** D182: a tab list that does not fit scrolls sideways in one row. No
 * screenshots, so these run on any platform. */

const open = (page: Page, id: string) =>
  page.goto(`/iframe.html?id=components-tabs--${id}&globals=theme:light`, { waitUntil: "networkidle" });

const list = (page: Page, n = 0) => page.getByRole("tablist").nth(n);
const scrollLeft = (l: Locator) => l.evaluate((el) => el.scrollLeft);

/** The element the story puts around `Tabs`: Storybook has a wrapper of its own. */
const around = (l: Locator) => l.locator("xpath=ancestor::*[@data-orientation][2]/..");

/** The selected tab's box against its list's, in px from the list's left. */
const selectedBox = (l: Locator) =>
  l.evaluate((el) => {
    const box = el.getBoundingClientRect();
    const tab = el.querySelector('[aria-selected="true"]')!.getBoundingClientRect();
    return { left: tab.left - box.left, right: tab.right - box.left, width: box.width };
  });

const expectInView = async (l: Locator) => {
  const b = await selectedBox(l);
  expect(b.left).toBeGreaterThanOrEqual(-1);
  expect(b.right).toBeLessThanOrEqual(b.width + 1);
};

const oneRow = (l: Locator) =>
  l.evaluate((el) => new Set([...el.children].map((t) => Math.round(t.getBoundingClientRect().top))).size === 1);

test("the tabs stay in one row and the list scrolls, not the page @interaction", async ({ page }) => {
  await open(page, "overflowing");
  for (const n of [0, 1, 2]) {
    expect(await oneRow(list(page, n))).toBe(true);
    expect(await list(page, n).evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true);
    expect(await list(page, n).evaluate((el) => el.scrollHeight - el.clientHeight)).toBe(0);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  expect(await page.evaluate(() => [scrollX, scrollY])).toEqual([0, 0]);
});

test("the selected tab is in view from the start, and the hidden ends are marked @interaction", async ({ page }) => {
  await open(page, "overflowing");
  await expect(list(page, 0)).toHaveAttribute("data-overflow", "end");
  await expect(list(page, 1)).toHaveAttribute("data-overflow", "both");
  await expect(list(page, 2)).toHaveAttribute("data-overflow", "start");
  for (const n of [0, 1, 2]) await expectInView(list(page, n));
  expect(await list(page, 0).evaluate((el) => getComputedStyle(el).maskImage)).toContain("gradient");
});

test("the arrows bring each tab into view @interaction", async ({ page }) => {
  await open(page, "overflowing");
  await list(page).getByRole("tab", { name: "All" }).focus();
  for (let i = 0; i < 7; i++) {
    await page.keyboard.press("ArrowRight");
    await expectInView(list(page));
  }
  await page.keyboard.press("End");
  await expectInView(list(page));
  await expect(list(page).getByRole("tab", { name: "Refunds" })).toBeFocused();
});

test("clicking the tab that peeks out brings it into view @interaction", async ({ page }) => {
  await open(page, "overflowing");
  const l = list(page);
  const box = (await l.boundingBox())!;
  await page.mouse.click(box.x + box.width - 30, box.y + box.height / 2);
  await expect(l.getByRole("tab", { selected: true })).not.toHaveText("All");
  await expect.poll(() => scrollLeft(l)).toBeGreaterThan(0);
  await expectInView(l);
});

test("a list that gets narrower keeps the selected tab in view; one that gets room drops the marks @interaction", async ({ page }) => {
  await open(page, "overflowing");
  const l = list(page, 1);
  const frame = around(l);
  await frame.evaluate((el) => (el.style.inlineSize = "200px"));
  await expect.poll(async () => { const b = await selectedBox(l); return b.left >= -1 && b.right <= b.width + 1; }).toBe(true);
  await expect(l).toHaveAttribute("tabindex", "-1");
  await frame.evaluate((el) => (el.style.inlineSize = "1000px"));
  await expect(l).not.toHaveAttribute("data-overflow", /.*/);
  await expect(l).not.toHaveAttribute("tabindex", /.*/);
  expect(await l.evaluate((el) => getComputedStyle(el).maskImage)).toBe("none");
});

test("tabs that arrive, or grow, keep the selected tab in view @interaction", async ({ page }) => {
  await open(page, "overflowing");
  const l = list(page, 1);
  // Straight into the DOM, as when a component inside the list renders alone.
  await l.evaluate((el) => {
    for (let i = 0; i < 4; i++) {
      const tab = el.querySelector('[aria-selected="false"]')!.cloneNode(true) as HTMLElement;
      tab.id = `late-${i}`;
      el.prepend(tab);
    }
  });
  await expect.poll(async () => { const b = await selectedBox(l); return b.left >= -1 && b.right <= b.width + 1; }).toBe(true);

  const last = list(page, 2);
  await last.evaluate((el) => el.querySelectorAll("[role=tab]").forEach((t) => t.append(" (1,234)")));
  await expect.poll(async () => { const b = await selectedBox(last); return b.left >= -1 && b.right <= b.width + 1; }).toBe(true);
});

test("labels that grow right after the list scrolled itself keep the selected tab in view @interaction", async ({ page }) => {
  await open(page, "overflowing");
  const l = list(page);
  // Same frame: the scroll event of the list's own move has not fired yet.
  await l.evaluate(async (el) => {
    const tabs = [...el.querySelectorAll<HTMLElement>("[role=tab]")];
    tabs.at(-1)!.click();
    while (tabs.at(-1)!.getAttribute("aria-selected") !== "true") await Promise.resolve();
    tabs.forEach((t) => t.append(" (1,234)"));
  });
  await page.waitForTimeout(200);
  await expectInView(l);
});

test("a selected tab nearly as wide as the list shows in full @interaction", async ({ page }) => {
  await open(page, "overflowing");
  const l = list(page, 1);
  const tab = await l.evaluate((el) => el.querySelector('[aria-selected="true"]')!.getBoundingClientRect().width);
  await around(l).evaluate((el, w) => (el.style.inlineSize = `${w}px`), Math.ceil(tab) + 12);
  await page.waitForTimeout(200);
  await expectInView(l);
});

test("a label that grows does not undo a scroll by the user @interaction", async ({ page }) => {
  await open(page, "overflowing");
  const l = list(page, 2);
  await l.evaluate((el) => (el.scrollLeft = 0));
  await expect(l).toHaveAttribute("data-overflow", "end");
  await l.evaluate((el) => el.querySelectorAll("[role=tab]").forEach((t) => t.append(" (1,234)")));
  await page.waitForTimeout(150);
  expect(await scrollLeft(l)).toBe(0);
});

test("no scrollbar takes room under the tabs @interaction", async ({ page }) => {
  await open(page, "overflowing");
  expect(await list(page).evaluate((el) => getComputedStyle(el).scrollbarWidth)).toBe("none");
});

test("a scroll by the user is left alone @interaction", async ({ page }) => {
  await open(page, "overflowing");
  const l = list(page, 2);
  await l.evaluate((el) => (el.scrollLeft = 0));
  await expect(l).toHaveAttribute("data-overflow", "end");
  await page.waitForTimeout(100);
  expect(await scrollLeft(l)).toBe(0);
});

test("right to left: the selected tab is in view and the hidden end is marked @interaction", async ({ page }) => {
  await page.addInitScript(() => document.addEventListener("DOMContentLoaded", () => (document.documentElement.dir = "rtl")));
  await open(page, "overflowing");
  await expect(list(page, 0)).toHaveAttribute("data-overflow", "end");
  await expect(list(page, 2)).toHaveAttribute("data-overflow", "start");
  await expectInView(list(page, 2));
  expect(await scrollLeft(list(page, 2))).toBeLessThan(0);
});

test("the list is one tab stop while it overflows @interaction", async ({ page }) => {
  await open(page, "overflowing");
  await page.keyboard.press("Tab");
  await expect(list(page).getByRole("tab", { name: "All" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("tabpanel").first()).toBeFocused();
});

/** Where the rule and the indicator are, from the bottom of the tabs. */
const lines = (l: Locator) =>
  l.evaluate((el) => {
    const tab = el.querySelector('[aria-selected="true"]')!;
    const t = tab.getBoundingClientRect();
    const after = getComputedStyle(tab, "::after");
    return {
      indicatorBottom: -parseFloat(after.bottom),
      indicatorHeight: parseFloat(after.height),
      listBottom: el.getBoundingClientRect().bottom - t.bottom,
      height: el.getBoundingClientRect().height - t.height,
    };
  });

test("the indicator rides the rule, in a list that fits and in one that scrolls @interaction", async ({ page }) => {
  await open(page, "horizontal");
  const fits = await lines(list(page));
  expect(fits).toEqual({ indicatorBottom: 1, indicatorHeight: 2, listBottom: 1, height: 1 });
  await expect(list(page)).not.toHaveAttribute("data-overflow", /.*/);
  await open(page, "overflowing");
  expect(await lines(list(page, 1))).toEqual(fits);
});

test("in a bar the list scrolls on its own line and its tabs meet the bar's rule @interaction", async ({ page }) => {
  await open(page, "bar-overflowing");
  const l = list(page);
  expect(await oneRow(l)).toBe(true);
  await expectInView(l);
  const gap = await l.evaluate((el) => {
    const bar = el.parentElement!.closest("[data-orientation]")!.parentElement!.getBoundingClientRect();
    const tab = el.querySelector('[aria-selected="true"]')!.getBoundingClientRect();
    return bar.bottom - tab.bottom;
  });
  expect(gap).toBe(1); // the bar's 1px rule, which the indicator covers
});

test("as a flex item, Tabs shrinks and the list scrolls @interaction", async ({ page }) => {
  await open(page, "many-tabs");
  await around(list(page)).evaluate((el) => {
    el.style.display = "flex";
    el.style.inlineSize = "300px";
  });
  await expect(list(page)).toHaveAttribute("data-overflow", "end");
  expect((await list(page).boundingBox())!.width).toBeLessThanOrEqual(300);
});

test("nested tab sets each draw in their own orientation @interaction", async ({ page }) => {
  await open(page, "nested-orientations");
  const style = (name: string) =>
    page.getByRole("tablist", { name }).evaluate((el) => {
      const s = getComputedStyle(el);
      const tab = getComputedStyle(el.querySelector('[aria-selected="true"]')!, "::after");
      return { direction: s.flexDirection, rule: s.borderInlineStartWidth, overflow: s.overflowX, bar: `${tab.width} ${tab.height}` };
    });
  for (const name of ["Outer vertical", "Inner vertical"]) {
    expect(await style(name)).toMatchObject({ direction: "column", rule: "1px", overflow: "visible", bar: expect.stringMatching(/^2px /) });
  }
  for (const name of ["Outer horizontal", "Inner horizontal"]) {
    expect(await style(name)).toMatchObject({ direction: "row", rule: "0px", overflow: "auto", bar: expect.stringMatching(/ 2px$/) });
  }
});

test("focusTab moves focus to a tab out of view and brings it in @interaction", async ({ page }) => {
  await open(page, "focus-by-value");
  await page.getByRole("button", { name: "Go to the missing document" }).click();
  await expect(page.getByRole("tab", { name: "Documents" })).toBeFocused();
  await expect(page.getByRole("tab", { name: "Documents" })).toHaveAttribute("aria-selected", "true");
  await expectInView(list(page));
});

test("forced colours keep the rule, and it stays under the tabs @interaction", async ({ page }) => {
  await page.emulateMedia({ forcedColors: "active" });
  await open(page, "horizontal");
  expect(await list(page).evaluate((el) => getComputedStyle(el).boxShadow)).toMatch(/^rgb\(0, 0, 0\) .*inset$/);
  await open(page, "bar-with-tab-list");
  expect(await list(page).evaluate((el) => getComputedStyle(el).boxShadow)).toBe("none");
  await open(page, "vertical");
  expect(await list(page).evaluate((el) => getComputedStyle(el).boxShadow)).toBe("none");
});

// Any tool that reads every style does this: axe, a browser extension.
test("the styles of a list that scrolls can be read (D218) @interaction", async ({ page }) => {
  await open(page, "overflowing");
  await expect(list(page, 0)).toHaveAttribute("data-overflow", "end");
  // Every one, as such a tool does. Firefox has no words for `mask` here, so what
  // counts is that the page is still there to answer. A crashed one never does.
  const read = list(page, 0).evaluate((el) => {
    const styles = getComputedStyle(el);
    return [...styles, "mask"].map((name) => styles.getPropertyValue(name)).length;
  });
  const silence = new Promise<number>((done) => setTimeout(done, 5000, 0));
  expect(await Promise.race([read.catch(() => 0), silence])).toBeGreaterThan(100);
});
