import { test, expect } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";

/** D182: the arrow on a tab list that scrolls. No screenshots, so these run on
 * any platform. */

const open = (page: Page, id: string, globals = "theme:light") =>
  page.goto(`/iframe.html?id=components-tabs--${id}&globals=${globals}`, { waitUntil: "networkidle" });

const list = (page: Page, n = 0) => page.getByRole("tablist").nth(n);
const arrowOf = (l: Locator) => l.locator("xpath=following-sibling::*[@data-psi-tablist-arrow]");

const geometry = (l: Locator) =>
  l.evaluate((el) => {
    const box = el.getBoundingClientRect();
    const a = el.nextElementSibling!.getBoundingClientRect();
    const tab = el.querySelector('[aria-selected="true"]')!.getBoundingClientRect();
    return {
      width: a.width,
      height: a.height,
      fromLeft: a.left - box.left,
      fromRight: box.right - a.right,
      top: a.top - tab.top,
      aboveBottom: box.bottom - a.bottom,
    };
  });

/** Whether an element of the list lies clear of the arrow. */
const clearOfArrow = (l: Locator, selector: string) =>
  l.evaluate((el, s) => {
    const a = el.nextElementSibling!.getBoundingClientRect();
    const t = el.querySelector(s)!.getBoundingClientRect();
    return t.right <= a.left + 1 || t.left >= a.right - 1;
  }, selector);

const settled = async (l: Locator) => {
  let last = NaN;
  await expect.poll(async () => { const now = await l.evaluate((el) => el.scrollLeft); const same = now === last; last = now; return same; }, { intervals: [120] }).toBe(true);
};

test("one arrow at a time: at the end while tabs are hidden there, then at the start @interaction", async ({ page }) => {
  await open(page, "overflowing");
  for (const [n, side] of [[0, "fromRight"], [1, "fromRight"], [2, "fromLeft"]] as const) {
    await expect(arrowOf(list(page, n))).toHaveCount(1);
    await expect(arrowOf(list(page, n))).toBeVisible();
    const g = await geometry(list(page, n));
    expect(g[side]).toBe(0);
    expect(g.width).toBeGreaterThanOrEqual(24);
    expect(g.height).toBeGreaterThanOrEqual(24);
    expect(g.top).toBe(0);
    expect(g.aboveBottom).toBe(1); // on the rule
  }
});

test("a list that fits has no arrow @interaction", async ({ page }) => {
  await open(page, "horizontal");
  await expect(arrowOf(list(page))).toBeHidden();
  await open(page, "vertical");
  await expect(arrowOf(list(page))).toBeHidden();
});

test("presses reach every tab, and one goes back to the start; they select nothing @interaction", async ({ page }) => {
  await open(page, "overflowing");
  const l = list(page);
  const seen = new Set<string>();
  const note = async () => {
    // Whole, and clear of the arrow and of both fades.
    const names = await l.evaluate((el) => {
      const box = el.getBoundingClientRect();
      const o = el.dataset.overflow!;
      const from = box.left + (o === "start" ? 48 : o === "both" ? 24 : 0) - 1;
      const to = box.right - (o === "start" ? 0 : 48) + 1;
      return [...el.children].filter((t) => { const r = t.getBoundingClientRect(); return r.left >= from && r.right <= to; }).map((t) => t.textContent!);
    });
    names.forEach((x) => seen.add(x));
  };
  await note();
  for (let i = 0; i < 8 && (await l.getAttribute("data-overflow")) !== "start"; i++) {
    await arrowOf(l).click();
    await settled(l);
    await note();
  }
  await expect(l).toHaveAttribute("data-overflow", "start");
  expect(seen.size).toBe(await l.getByRole("tab").count());
  await expect(l.getByRole("tab", { selected: true })).toHaveText("All");
  // One press goes all the way back: in the middle there is no `<`.
  await arrowOf(l).click();
  await settled(l);
  expect(await l.evaluate((el) => el.scrollLeft)).toBe(0);
});

test("the scroll is smooth, and instant under reduced motion @interaction", async ({ page }) => {
  // What the list has scrolled to at once, before a frame has passed.
  const atOnce = (l: Locator) =>
    l.evaluate((el) => {
      (el.nextElementSibling as HTMLElement).click();
      return el.scrollLeft;
    });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await open(page, "overflowing");
  expect(await atOnce(list(page))).toBe(0);
  await expect.poll(() => list(page).evaluate((el) => el.scrollLeft)).toBeGreaterThan(100);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page, "overflowing");
  expect(await atOnce(list(page))).toBeGreaterThan(100);
});

test("a press leaves focus on the tab, and the arrow is no tab stop @interaction", async ({ page }) => {
  await open(page, "overflowing");
  const all = list(page).getByRole("tab", { name: "All" });
  await page.keyboard.press("Tab");
  await expect(all).toBeFocused();
  await arrowOf(list(page)).click();
  await settled(list(page));
  await expect(all).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("tabpanel").first()).toBeFocused();
});

test("a double click that reaches the end does not select the tab under it @interaction", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page, "overflowing");
  const l = list(page);
  // One press away from the end.
  await l.evaluate((el) => (el.scrollLeft = el.scrollWidth - el.clientWidth - 40));
  await expect(l).toHaveAttribute("data-overflow", "both");
  const box = (await arrowOf(l).boundingBox())!;
  await page.mouse.dblclick(box.x + box.width / 2, box.y + box.height / 2);
  await expect(l).toHaveAttribute("data-overflow", "start");
  await expect(l.getByRole("tab", { selected: true })).toHaveText("All");
  await expect(l.getByRole("tab", { name: "Refunds" })).not.toBeFocused();
  // A click of its own there does select it.
  await page.waitForTimeout(700);
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await expect(l.getByRole("tab", { selected: true })).toHaveText("Refunds");
});

test("the selected and the focused tab are never under the arrow @interaction", async ({ page }) => {
  await open(page, "overflowing");
  for (const n of [0, 1, 2]) expect(await clearOfArrow(list(page, n), '[aria-selected="true"]')).toBe(true);
  const l = list(page);
  await l.getByRole("tab", { name: "All" }).focus();
  for (const key of [...Array(6).fill("ArrowRight"), ...Array(6).fill("ArrowLeft"), "End", "Home"]) {
    await page.keyboard.press(key);
    expect(await clearOfArrow(l, ":focus"), key).toBe(true);
  }
  // In a list with little room beside the tab, too.
  const middle = list(page, 1);
  const tab = await middle.evaluate((el) => el.querySelector('[aria-selected="true"]')!.getBoundingClientRect().width);
  for (const room of [80, 50, 26]) {
    await middle.locator("xpath=../../..").evaluate((el, w) => (el.style.inlineSize = `${w}px`), Math.ceil(tab) + room);
    await expect.poll(() => clearOfArrow(middle, '[aria-selected="true"]'), `${room}px of room`).toBe(true);
  }
});

test("under the arrow the tabs are masked out, but the rule and the indicator are whole @interaction", async ({ page }) => {
  await open(page, "overflowing");
  const mask = await list(page).evaluate((el) => {
    const s = getComputedStyle(el);
    return { image: s.maskImage, size: s.maskSize, rule: getComputedStyle(el.parentElement!).boxShadow };
  });
  // Gone for the arrow's 24px, whole again after 24 more.
  expect(mask.image).toContain("rgb(0, 0, 0) calc(100% - 48px), rgba(0, 0, 0, 0) calc(100% - 24px)");
  expect(mask.size).toBe("100% 100%, 100% 2px");
  expect(mask.rule).toContain("inset");
});

test("the arrow moves nothing when it appears @interaction", async ({ page }) => {
  await open(page, "overflowing");
  const at = () => page.getByRole("tab").evaluateAll((els) => els.map((e) => { const r = e.getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; }));
  const shown = await at();
  await page.addStyleTag({ content: "[data-psi-tablist-arrow]{display:none!important}" });
  expect(await at()).toEqual(shown);
});

test("right to left: the arrow is at the left, points left and scrolls left @interaction", async ({ page }) => {
  await page.addInitScript(() => document.addEventListener("DOMContentLoaded", () => (document.documentElement.dir = "rtl")));
  await open(page, "overflowing");
  const flips = (l: Locator) =>
    l.evaluate((el) => {
      const a = el.nextElementSibling!;
      const x = (e: Element) => (getComputedStyle(e).scale === "-1 1" ? -1 : 1);
      return x(a) * x(a.firstElementChild!);
    });
  expect((await geometry(list(page, 0))).fromLeft).toBe(0);
  expect(await flips(list(page, 0))).toBe(-1); // the icon points right, so this is `<`
  expect((await geometry(list(page, 2))).fromRight).toBe(0);
  expect(await flips(list(page, 2))).toBe(1);
  for (const n of [0, 1, 2]) expect(await clearOfArrow(list(page, n), '[aria-selected="true"]')).toBe(true);
  await arrowOf(list(page)).click();
  await expect.poll(() => list(page).evaluate((el) => el.scrollLeft)).toBeLessThan(-100);
});

test("in a bar and in compact density the arrow stands on the tabs @interaction", async ({ page }) => {
  await open(page, "bar-overflowing");
  await expect(arrowOf(list(page))).toBeVisible();
  expect(await geometry(list(page))).toMatchObject({ top: 0, aboveBottom: 1, fromRight: 0 });
  await open(page, "overflowing");
  const normal = await geometry(list(page));
  await page.evaluate(() => document.querySelector("#storybook-root")!.setAttribute("data-psi-density", "compact"));
  const compact = await geometry(list(page));
  expect(compact.height).toBeLessThan(normal.height);
  expect(compact.height).toBeGreaterThanOrEqual(24);
  expect(compact.top).toBe(0);
});

test("a class on TabList places the box, and its gap reaches the tabs @interaction", async ({ page }) => {
  await open(page, "overflowing");
  const g = await list(page).evaluate((el) => {
    const box = el.parentElement!;
    box.style.cssText = "gap: 24px; margin-inline: 20px; max-inline-size: 240px; padding-inline: 10px";
    const [a, b] = [el.children[0]!.getBoundingClientRect(), el.children[1]!.getBoundingClientRect()];
    return { gap: b.left - a.right, listWidth: el.getBoundingClientRect().width };
  });
  expect(g).toEqual({ gap: 24, listWidth: 240 });
  await expect.poll(async () => (await geometry(list(page))).fromRight).toBe(0);
});

test("forced colours draw the arrow @interaction", async ({ page }) => {
  await page.emulateMedia({ forcedColors: "active" });
  await open(page, "overflowing");
  await expect(arrowOf(list(page))).toBeVisible();
  expect(await arrowOf(list(page)).locator("svg").evaluate((el) => getComputedStyle(el).stroke)).toBe("rgb(0, 0, 0)");
});
