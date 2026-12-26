import { test, expect } from "@playwright/test";
import type { Page } from "@playwright/test";

/** D197 — every word reads at 4.5:1 on what is drawn behind it: on the token
 * pages, on tags in a table's plain, hovered and selected rows, and on a Field
 * in an alert. The token gate holds the pairs; this holds that the components
 * draw those pairs, and it reads the colours the browser computed. */

const PAGES = ["color-tokens--all-color-tokens", "display--specimens", "layout--specimens", "motion--specimens",
  "spacing--scale", "typography--specimens"].map((id) => `tokens-and-assets-${id}`)
  .concat("components-statustag--in-table", "feedback-inlinealert--with-field");

test("a NavBar's links, the current one too, clear 4.5:1 in all four themes (D225) @interaction", async ({ page }) => {
  for (const theme of ["light", "dark", "acme", "ember"]) {
    await page.goto(`/iframe.html?id=components-navbar--current-section&globals=theme:${theme}`, { waitUntil: "networkidle" });
    const { read, faint } = await readText(page, "header nav");
    expect(read, theme).toBe(3);
    expect(faint, theme).toEqual([]);
  }
});

/** How many texts are in `root`, and those under 4.5:1. */
const readText = (page: Page, root: string) =>
  page.evaluate((within) => {
    const ctx = Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d", { willReadFrequently: true })!;
    /** One layer over another, as the browser blends them. */
    const over = (layers: string[]) => {
      ctx.clearRect(0, 0, 1, 1);
      for (const layer of layers) { ctx.fillStyle = layer; ctx.fillRect(0, 0, 1, 1); }
      return [...ctx.getImageData(0, 0, 1, 1).data].slice(0, 3);
    };
    const luminance = (px: number[]) => {
      const [r, g, b] = px.map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4)) as [number, number, number];
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const texts = document.createTreeWalker(document.querySelector(within)!, NodeFilter.SHOW_TEXT);
    const faint = new Set<string>();
    let read = 0;
    while (texts.nextNode()) {
      const words = texts.currentNode.textContent!.trim();
      const el = texts.currentNode.parentElement!;
      if (words === "" || el.getClientRects().length === 0) continue;
      const behind: string[] = [];
      for (let at: Element | null = el; at; at = at.parentElement) behind.unshift(getComputedStyle(at).backgroundColor);
      const ground = ["#fff", ...behind];
      const [a, b] = [luminance(over([...ground, getComputedStyle(el).color])), luminance(over(ground))].sort((x, y) => y - x) as [number, number];
      const ratio = (a + 0.05) / (b + 0.05);
      read++;
      if (ratio < 4.5) faint.add(`${ratio.toFixed(2)} "${words.slice(0, 40)}"`);
    }
    return { read, faint: [...faint] };
  }, root);

for (const id of PAGES) {
  test(`${id}: every text clears 4.5:1 in all four themes @interaction`, async ({ page }) => {
    for (const theme of ["light", "dark", "acme", "ember"]) {
      await page.goto(`/iframe.html?id=${id}&globals=theme:${theme}`, { waitUntil: "networkidle" });
      const { read, faint } = await readText(page, "#storybook-root");
      expect(read, theme).toBeGreaterThan(5);
      expect(faint, theme).toEqual([]);
    }
  });
}

/** The danger item, and the radio and checkbox items beside a plain one. A
 * disabled item has no hover fill, and WCAG asks nothing of its text. */
for (const id of ["default", "choices"]) {
  test(`menu--${id}: every enabled item clears 4.5:1 while hovered, in all four themes @interaction`, async ({ page }) => {
    for (const theme of ["light", "dark", "acme", "ember"]) {
      await page.mouse.move(990, 790); // off the last theme's menu
      await page.goto(`/iframe.html?id=components-menu--${id}&globals=theme:${theme}`, { waitUntil: "networkidle" });
      const items = page.locator("[data-psi-menu-item]:not([aria-disabled=true])");
      await expect(items.first()).toBeVisible();
      const plain = await items.first().evaluate((el) => getComputedStyle(el).backgroundColor);
      for (let i = 0; i < await items.count(); i++) {
        await items.nth(i).hover();
        expect(await items.nth(i).evaluate((el) => getComputedStyle(el).backgroundColor)).not.toBe(plain);
        const { read, faint } = await readText(page, "[data-psi-menu-item]:hover");
        expect(read).toBe(1);
        expect(faint, `${theme}, item ${i}`).toEqual([]);
      }
    }
  });
}

/** D206: a chip's label and all a card holds, chosen or not, at rest, under the
 * pointer and pressed. */
for (const [id, part] of [["chip--groups", "[data-psi-chip]"], ["card--selected", "[class*='_card_']"]] as const) {
  test(`${id}: every text clears 4.5:1 at rest, hovered and pressed, in all four themes @interaction`, async ({ page }) => {
    for (const theme of ["light", "dark", "acme", "ember"]) {
      await page.mouse.move(990, 790);
      await page.goto(`/iframe.html?id=components-${id}&globals=theme:${theme}`, { waitUntil: "networkidle" });
      await page.addStyleTag({ content: "* { transition: none !important; }" });
      const parts = page.locator(part);
      expect(await parts.count()).toBeGreaterThan(2);
      expect((await readText(page, "#storybook-root")).faint, `${theme}, at rest`).toEqual([]);
      for (let i = 0; i < await parts.count(); i++) {
        await parts.nth(i).hover({ position: { x: 6, y: 12 } });
        expect((await readText(page, "#storybook-root")).faint, `${theme}, ${i} hovered`).toEqual([]);
        await page.mouse.down();
        expect((await readText(page, "#storybook-root")).faint, `${theme}, ${i} pressed`).toEqual([]);
        await page.mouse.up();
      }
    }
  });
}
