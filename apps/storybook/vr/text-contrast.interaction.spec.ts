import { test, expect } from "@playwright/test";

/** D197 — every word reads at 4.5:1 on what is drawn behind it: on the token
 * pages, on tags in a table's plain, hovered and selected rows, and on a Field
 * in an alert. The token gate holds the pairs; this holds that the components
 * draw those pairs, and it reads the colours the browser computed. */

const PAGES = ["color-tokens--all-color-tokens", "display--specimens", "layout--specimens", "motion--specimens",
  "spacing--scale", "typography--specimens"].map((id) => `tokens-and-assets-${id}`)
  .concat("components-statustag--in-table", "feedback-inlinealert--with-field");

for (const id of PAGES) {
  test(`${id}: every text clears 4.5:1 in all four themes @interaction`, async ({ page }) => {
    for (const theme of ["light", "dark", "acme", "ember"]) {
      await page.goto(`/iframe.html?id=${id}&globals=theme:${theme}`, { waitUntil: "networkidle" });
      const { read, faint } = await page.evaluate(() => {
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
        const texts = document.createTreeWalker(document.querySelector("#storybook-root")!, NodeFilter.SHOW_TEXT);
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
      });
      expect(read, theme).toBeGreaterThan(5);
      expect(faint, theme).toEqual([]);
    }
  });
}
