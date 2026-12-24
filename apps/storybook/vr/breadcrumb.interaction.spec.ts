import { test, expect } from "@playwright/test";
import type { Page } from "@playwright/test";

/** D204: a path that fits itself to its room. jsdom has no widths. */

const go = async (page: Page, id: string) => {
  await page.goto(`/iframe.html?id=components-breadcrumb--${id}&globals=theme:light`, { waitUntil: "networkidle" });
  await expect(page.locator("[data-measured]").first()).toBeVisible();
};
/** What shows of a path, and whether it stays in its row and its room. */
const read = (page: Page, index = 0) =>
  page.getByRole("navigation").nth(index).evaluate((nav) => {
    const shown = [...nav.querySelectorAll<HTMLElement>("ol > li")].filter((li) => !li.hidden);
    return {
      levels: shown.map((li) => (li.querySelector("button") ? "…" : li.textContent)),
      rows: new Set(shown.map((li) => Math.round(li.getBoundingClientRect().top + li.getBoundingClientRect().height / 2))).size,
      over: nav.scrollWidth - nav.clientWidth,
      low: Math.min(...shown.map((li) => li.querySelector("a, button, span")!.getBoundingClientRect().height)),
    };
  });
const setRow = (page: Page, width: number) =>
  page.evaluate((w) => { document.querySelector<HTMLElement>("[data-testid=row]")!.style.width = `${w}px`; }, width);

test("with room, the whole path in one row @interaction", async ({ page }) => {
  await go(page, "default");
  const path = await read(page);
  expect(path.levels).toEqual(["Home", "Cards", "Germany", "Berlin office", "Blocked", "Card 4021"]);
  expect(path.rows).toBe(1);
  await expect(page.getByRole("button")).toHaveCount(0);
});

test("with less room, one row that stays in it, and nothing under 24px high @interaction", async ({ page }) => {
  for (const id of ["narrow", "compact", "right-to-left"]) {
    await go(page, id);
    const count = await page.getByRole("navigation").count();
    for (let i = 0; i < count; i++) {
      const path = await read(page, i);
      expect(path.rows, `${id} ${i}`).toBe(1);
      expect(path.over, `${id} ${i}`).toBeLessThanOrEqual(0);
      expect(path.low, `${id} ${i}`).toBeGreaterThanOrEqual(24);
      expect(path.levels.at(-1), `${id} ${i}`).toMatch(/Card 4021|Invoice/);
    }
  }
});

test("levels go from the second on, the first one last @interaction", async ({ page }) => {
  await go(page, "narrow");
  const seen = [];
  for (let i = 0; i < 4; i++) seen.push((await read(page, i)).levels);
  for (const levels of seen) expect(levels).toContain("…");
  const counts = seen.map((l) => l.length);
  expect([...counts].sort((a, b) => b - a)).toEqual(counts);
  expect(seen[0][0]).toBe("Home");
  expect(seen[0][1]).toBe("…");
  expect(seen[3]).toEqual(["…", "Card 4021"]);
});

test("the button opens the hidden levels, in order, as links @interaction", async ({ page }) => {
  await go(page, "narrow");
  const nav = page.getByRole("navigation", { name: "160" });
  await nav.getByRole("button", { name: "Show 5 more levels" }).click();
  const items = page.getByRole("menuitem");
  await expect(items).toHaveText(["Home", "Cards", "Germany", "Berlin office", "Blocked"]);
  await items.nth(1).click();
  expect(await page.evaluate(() => location.hash)).toBe("#cards");
  await expect(page.getByRole("menu")).toBeHidden();
});

test("in a flex row it shortens and grows back, and focus follows @interaction", async ({ page }) => {
  await go(page, "in-a-row");
  await setRow(page, 900);
  await expect.poll(async () => (await read(page)).levels.length).toBe(6);
  await page.getByRole("link", { name: "Cards" }).focus();
  await setRow(page, 360);
  const more = page.getByRole("navigation").getByRole("button");
  await expect(more).toBeFocused();
  expect((await read(page)).over).toBeLessThanOrEqual(0);
  await setRow(page, 900);
  await expect(page.getByRole("link", { name: "Cards" })).toBeFocused();
  expect((await read(page)).levels).toHaveLength(6);
});

test("an open menu goes with its button @interaction", async ({ page }) => {
  await go(page, "in-a-row");
  await setRow(page, 360);
  await page.getByRole("navigation").getByRole("button").click();
  await expect(page.getByRole("menu")).toBeVisible();
  await setRow(page, 900);
  await expect(page.getByRole("menu")).toBeHidden();
  await expect(page.getByRole("link", { name: "Cards" })).toBeFocused();
});

test("the current page's long name is cut, and the page does not scroll sideways @interaction", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 600 });
  await go(page, "narrow");
  const name = page.getByRole("navigation", { name: "A long name" }).locator("[aria-current=page]");
  expect(await name.evaluate((el) => el.scrollWidth > el.clientWidth && getComputedStyle(el).textOverflow)).toBe("ellipsis");
  await go(page, "default");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
