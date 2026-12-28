import { test, expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { belowAnchorFloor } from "./below-anchor-floor.js";
import { settled } from "./settled";

/** D226 — what jsdom cannot show of a Combobox with `manyOptions`: whether the list is
 * ever without options, where it opens, and whether its size stays as it is. */

const axe = readFileSync(createRequire(import.meta.url).resolve("axe-core/axe.min.js"), "utf8");

const go = (page: Page, id: string, theme = "light") =>
  page.goto(`/iframe.html?id=components-combobox--${id}&globals=theme:${theme}`, { waitUntil: "networkidle" });
const twoFrames = (page: Page) => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
const listOpen = (page: Page) => page.locator("[data-psi-combobox-popup]").evaluate((el) => el.matches(":popover-open"));

async function openList(page: Page) {
  await page.getByRole("combobox").focus();
  await page.keyboard.press("ArrowDown");
  await expect.poll(() => listOpen(page)).toBe(true);
  await settled(page);
  await twoFrames(page);
}

/** What the list shows now: every option where its number says, no empty place in the
 * view, and the highlighted one, which the input names. */
const shown = (page: Page) =>
  page.evaluate(() => {
    const popup = document.querySelector<HTMLElement>("[data-psi-combobox-popup]")!;
    const listbox = popup.querySelector<HTMLElement>("[role=listbox]")!;
    const options = [...listbox.querySelectorAll<HTMLElement>("[role=option]")];
    const box = popup.getBoundingClientRect();
    const start = listbox.getBoundingClientRect().top;
    const heights = [...new Set(options.map((option) => Math.round(option.getBoundingClientRect().height * 10) / 10))];
    const place = (option: HTMLElement) => Number(option.getAttribute("aria-posinset")) - 1;
    const misplaced = options.filter((option) => Math.abs(option.getBoundingClientRect().top - start - place(option) * heights[0]) > 1).length;
    let empty = 0;
    const end = Math.min(box.bottom, listbox.getBoundingClientRect().bottom);
    for (let y = Math.max(box.top, start) + 3; y < end - 3; y += 10) {
      if (!document.elementFromPoint(box.left + 40, y)?.closest("[role=option]")) empty++;
    }
    const id = document.querySelector("[role=combobox]")!.getAttribute("aria-activedescendant");
    const active = id === null ? null : document.getElementById(id);
    const at = active?.getBoundingClientRect();
    return {
      drawn: options.length,
      heights,
      misplaced,
      empty,
      width: Math.round(box.width * 10) / 10,
      sideways: popup.scrollWidth > popup.clientWidth,
      cut: options.filter((option) => [...option.querySelectorAll("span, div")].some((part) => getComputedStyle(part).overflowX === "hidden" && part.scrollWidth > part.clientWidth)).length,
      active: active?.getAttribute("aria-posinset") ?? null,
      named: id !== null && active === null ? "an option that is not in the page" : "",
      activeInView: at ? at.top >= box.top - 0.5 && at.bottom <= box.bottom + 0.5 : null,
      last: options.at(-1)?.getAttribute("aria-posinset"),
      size: options[0]?.getAttribute("aria-setsize"),
    };
  });

const scrollTo = async (page: Page, top: number) => {
  await page.locator("[data-psi-combobox-popup]").evaluate((el, top) => { el.scrollTop = top; }, top);
  await twoFrames(page);
};

/** Reads the list in every frame from now on, as the browser is about to paint it. */
const watchFrames = (page: Page) =>
  page.evaluate(() => {
    const seen = ((window as unknown as { seen: string[] }).seen = [] as string[]);
    const popup = document.querySelector<HTMLElement>("[data-psi-combobox-popup]")!;
    const channel = new MessageChannel();
    const read = () => {
      if (popup.matches(":popover-open")) {
        const box = popup.getBoundingClientRect();
        const active = popup.querySelector("[data-highlighted]")?.getBoundingClientRect();
        const middle = document.elementFromPoint(box.left + 40, box.top + box.height / 2)?.closest("[role=option]");
        const options = [...popup.querySelectorAll("[role=option]")];
        const covers = options.some((option) => { const at = option.getBoundingClientRect(); return at.top < box.top + box.height / 2 && at.bottom > box.top + box.height / 2; });
        // Its own width: it is drawn narrower while it opens (D231).
        seen.push(`${popup.offsetWidth} ${middle || covers ? "" : "empty "}${active && active.top >= box.top - 1 && active.bottom <= box.bottom + 1 ? "in view" : "out of view"}`);
      }
      requestAnimationFrame(() => channel.port2.postMessage(0));
    };
    // After the frame's own callbacks, scroll events and layout.
    channel.port1.onmessage = read;
    requestAnimationFrame(() => channel.port2.postMessage(0));
  });
const frames = (page: Page) => page.evaluate(() => [...new Set((window as unknown as { seen: string[] }).seen)]);

for (const id of ["open-many-options", "open-many-options-drawn", "open-many-options-two-lines"]) {
  test(`${id}: no empty place and one width, wherever it is scrolled @interaction`, async ({ page }) => {
    await go(page, id);
    await openList(page);
    const { width, heights } = await shown(page);
    expect(heights).toHaveLength(1);
    // The option at 700 has a name wider than the field: it is not cut.
    for (const place of [0, 3, 40, 695, 2098, 4995, 4000, 1200, 0]) {
      await scrollTo(page, place * heights[0]);
      const top = await page.locator("[data-psi-combobox-popup]").evaluate((el) => [el.scrollTop, el.scrollHeight - el.clientHeight]);
      expect(top[0], `at ${place}`).toBeCloseTo(Math.min(place * heights[0], top[1]), -1);
      const now = await shown(page);
      expect(now, `at ${place}`).toMatchObject({ heights, width, misplaced: 0, empty: 0, sideways: false, cut: 0, size: "5000", named: "" });
      expect(now.drawn).toBeLessThan(50);
    }
  });
}

test("codes of one length are cut nowhere @interaction", async ({ page }) => {
  await go(page, "many-options-of-one-length");
  await openList(page);
  const { width } = await shown(page);
  expect(width).toBeGreaterThan(100);
  for (let place = 0; place < 5000; place += 125) {
    await scrollTo(page, place * 36);
    expect(await shown(page), `at ${place}`).toMatchObject({ width, cut: 0, empty: 0 });
  }
});

test("the picked option is in view in every frame from the first @interaction", async ({ page }) => {
  for (const id of ["open-many-options", "open-many-options-drawn", "open-many-options-two-lines"]) {
    await go(page, id);
    await page.getByRole("combobox").focus();
    await watchFrames(page);
    await page.keyboard.press("ArrowDown");
    await expect.poll(() => listOpen(page)).toBe(true);
    await settled(page);
    await page.waitForTimeout(300);
    const seen = await frames(page);
    expect(seen, id).toEqual([expect.stringMatching(/^\d+ in view$/)]);
  }
});

test("the keys reach every option, and the one they are on is in the page and in view @interaction", async ({ page }) => {
  await go(page, "open-many-options");
  await openList(page);
  expect(await shown(page)).toMatchObject({ active: "3000", activeInView: true });
  const press = async (key: string, place: number) => {
    await page.keyboard.press(key);
    await expect.poll(async () => (await shown(page)).active).toBe(String(place));
    await twoFrames(page);
    expect(await shown(page), `${key} to ${place}`).toMatchObject({ activeInView: true, misplaced: 0, empty: 0, named: "" });
  };
  for (let i = 1; i <= 12; i++) await press("ArrowDown", 3000 + i);
  await press("PageDown", 3022);
  await press("PageUp", 3012);
  await press("ArrowUp", 3011);
  // From a place far from the highlighted one.
  await scrollTo(page, 0);
  await press("ArrowUp", 3010);

  await page.getByRole("combobox").fill("");
  await expect.poll(async () => (await shown(page)).active).toBe("1");
  await press("ArrowUp", 5000);
  await press("ArrowDown", 1);
});

test("typing goes over the whole list, and the list starts at its top again @interaction", async ({ page }) => {
  await go(page, "open-many-options");
  await openList(page);
  const { width } = await shown(page);
  const input = page.getByRole("combobox");
  await input.fill("Overseas");
  await expect.poll(async () => (await shown(page)).size).toBe("7");
  expect(await shown(page)).toMatchObject({ drawn: 7, active: "1", activeInView: true, misplaced: 0, empty: 0, cut: 0, named: "" });
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("Enter");
  await expect(input).toHaveValue(/ 4900 International and Overseas Trading$/);
  await openList(page);
  expect(await shown(page)).toMatchObject({ width, active: "4900", activeInView: true, empty: 0 });
});

test("a press picks the option under the pointer, far down the list @interaction", async ({ page }) => {
  await go(page, "open-many-options");
  await openList(page);
  await scrollTo(page, 36 * 1000);
  await page.locator('[role=option][aria-posinset="1004"]').click();
  await expect(page.getByRole("combobox")).toHaveValue(/ 1004$/);
  await expect.poll(() => listOpen(page)).toBe(false);
});

test("the wheel leaves no empty place and does not move the width @interaction", async ({ page }) => {
  await go(page, "open-many-options");
  await openList(page);
  const box = (await page.locator("[data-psi-combobox-popup]").boundingBox())!;
  await page.mouse.move(box.x + 80, box.y + box.height / 2);
  await watchFrames(page);
  for (let i = 0; i < 30; i++) {
    // About three turns of a wheel at once.
    await page.mouse.wheel(0, i % 10 > 6 ? -300 : 300);
    await page.waitForTimeout(20);
  }
  await page.waitForTimeout(150);
  const seen = await frames(page);
  expect(seen.filter((frame) => frame.includes("empty"))).toEqual([]);
  expect(new Set(seen.map((frame) => frame.split(" ")[0])).size).toBe(1);
  expect(await shown(page)).toMatchObject({ misplaced: 0, empty: 0 });
});

test("in a dialog it opens at the picked option, and Escape closes the list alone @interaction", async ({ page }) => {
  await go(page, "many-options-in-dialog");
  const dialog = page.locator("dialog[open]");
  await expect(dialog).toBeVisible();
  await page.getByRole("combobox").click();
  await expect.poll(() => listOpen(page)).toBe(true);
  await settled(page);
  await twoFrames(page);
  expect(await shown(page)).toMatchObject({ active: "3000", activeInView: true, misplaced: 0, empty: 0 });
  await scrollTo(page, 100_000);
  expect(await shown(page)).toMatchObject({ misplaced: 0, empty: 0, active: "3000", named: "" });
  // An edit drops the value, and Escape brings it back.
  await page.keyboard.type("x");
  await page.keyboard.press("Escape");
  await expect.poll(() => listOpen(page)).toBe(false);
  await expect(page.getByRole("combobox")).toHaveValue(/ 3000$/);
  await expect(dialog).toBeVisible();
});

test("the density sets the height, also while the list is open @interaction", async ({ page }) => {
  await go(page, "open-many-options-two-lines");
  await openList(page);
  expect((await shown(page)).heights).toEqual([52]);
  await page.evaluate(() => { document.documentElement.dataset.psiDensity = "compact"; });
  await expect.poll(async () => (await shown(page)).misplaced).toBe(0);
  await twoFrames(page);
  const compact = await shown(page);
  expect(compact.heights[0]).toBeLessThan(52);
  expect(compact).toMatchObject({ misplaced: 0, empty: 0, activeInView: true });

  await page.keyboard.press("Escape");
  await openList(page);
  expect(await shown(page)).toMatchObject({ heights: compact.heights, misplaced: 0, empty: 0, activeInView: true });
});

test("the density changes the height also where the field sets the width @interaction", async ({ page }) => {
  await go(page, "many-options-in-a-wide-field");
  await openList(page);
  expect(await shown(page)).toMatchObject({ heights: [36], active: "2001", activeInView: true });
  await page.evaluate(() => { document.documentElement.dataset.psiDensity = "compact"; });
  await expect.poll(async () => (await shown(page)).misplaced).toBe(0);
  expect(await shown(page)).toMatchObject({ heights: [28], misplaced: 0, empty: 0, activeInView: true });
});

test("options that get higher while the list is open keep their places @interaction", async ({ page }) => {
  await go(page, "many-options-of-two-heights");
  await openList(page);
  expect(await shown(page)).toMatchObject({ heights: [36], active: "6" });
  await page.evaluate(() => { document.documentElement.style.setProperty("--row", "44px"); });
  await expect.poll(async () => (await shown(page)).misplaced).toBe(0);
  // As in an ordinary list, the place that is scrolled to stays, and the next key goes to the highlight.
  expect(await shown(page)).toMatchObject({ heights: [60], misplaced: 0, empty: 0, active: "6" });
  await page.keyboard.press("ArrowDown");
  await expect.poll(async () => await shown(page)).toMatchObject({ active: "7", activeInView: true, misplaced: 0, empty: 0 });
});

test("higher options do not scroll the list further than the picked one needs @interaction", async ({ page }) => {
  await go(page, "many-options-of-two-heights");
  await page.evaluate(() => { document.documentElement.style.setProperty("--row", "40px"); });
  await openList(page);
  expect(await shown(page)).toMatchObject({ heights: [56], active: "6", activeInView: true });
  const { bottom, top } = await page.evaluate(() => {
    const popup = document.querySelector<HTMLElement>("[data-psi-combobox-popup]")!;
    return { top: popup.scrollTop, bottom: popup.getBoundingClientRect().bottom - popup.querySelector("[data-highlighted]")!.getBoundingClientRect().bottom };
  });
  expect(top).toBeGreaterThan(0);
  expect(bottom).toBeLessThan(6);
});

test("options that an app draws in two heights all get the higher one @interaction", async ({ page }) => {
  await go(page, "many-options-of-two-heights");
  await openList(page);
  expect((await shown(page)).heights).toEqual([36]);
  await scrollTo(page, 36 * 45);
  await expect.poll(async () => (await shown(page)).heights).toEqual([56]);
  expect(await shown(page)).toMatchObject({ misplaced: 0, empty: 0 });
  await scrollTo(page, 56 * 3000);
  expect(await shown(page)).toMatchObject({ heights: [56], misplaced: 0, empty: 0 });
});

/** Not by the pointer: a press outside would close the list. */
const give = (page: Page, name: string) => page.getByRole("button", { name }).evaluate((button: HTMLElement) => button.click());

test("options that load: none, thousands, three, none @interaction", async ({ page }) => {
  await go(page, "many-options-that-load");
  await openList(page);
  await expect(page.locator("[data-psi-combobox-status]")).toHaveText("Loading…");
  await give(page, "Give 5000");
  await expect.poll(async () => (await shown(page)).size).toBe("5000");
  await twoFrames(page);
  expect(await shown(page)).toMatchObject({ misplaced: 0, empty: 0 });
  await scrollTo(page, 90_000);
  expect(await shown(page)).toMatchObject({ misplaced: 0, empty: 0 });
  await give(page, "Give 3");
  await expect.poll(async () => (await shown(page)).drawn).toBe(3);
  await give(page, "Give 0");
  await expect(page.locator("[data-psi-combobox-status]")).toHaveText("No options");
  await give(page, "Give 5000");
  await twoFrames(page);
  expect(await shown(page)).toMatchObject({ size: "5000", misplaced: 0, empty: 0 });
});

test("in a browser without CSS anchors it opens at the picked option too @interaction", async ({ page }) => {
  const switchedOff = await belowAnchorFloor(page);
  await go(page, "open-many-options");
  await openList(page);
  expect(switchedOff()).toBeGreaterThan(0);
  const { width } = await shown(page);
  expect(await shown(page)).toMatchObject({ active: "3000", activeInView: true, misplaced: 0, empty: 0, cut: 0 });
  await scrollTo(page, 36 * 695);
  expect(await shown(page)).toMatchObject({ width, misplaced: 0, empty: 0, cut: 0 });
});

for (const theme of ["light", "dark", "ember", "acme"]) {
  test(`axe finds nothing in the long list in ${theme} @interaction`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await go(page, "open-many-options-two-lines", theme);
    await openList(page);
    await page.addScriptTag({ content: axe });
    const violations = await page.evaluate(async () => {
      // @ts-expect-error axe is a global of the script above
      const result = await axe.run("#storybook-root", {
        runOnly: ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"],
        // As in every long list here: the arrow keys scroll it from the input.
        rules: { "scrollable-region-focusable": { enabled: false } },
      });
      return result.violations.map((v: { id: string; nodes: { html: string }[] }) => [v.id, v.nodes.map((n) => n.html)]);
    });
    expect(violations).toEqual([]);
  });
}
