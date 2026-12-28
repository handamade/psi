import { readFileSync } from "node:fs";
import { test, expect } from "@playwright/test";

import { BASE, runAxe } from "./helpers";

/** D234: the gradients on the Color page. axe leaves text on a gradient to a
 * person, so the text's colour is read here: it is the one that was measured. */
const NAMES = ["hero", "promo", "feature"] as const;
const THEMES = ["light", "dark", "acme", "ember"] as const;
const resolved = (theme: string) =>
  JSON.parse(readFileSync(`packages/tokens/dist/resolved/${theme}.json`, "utf8")) as { gradients: Record<string, { text: string }> };

test("each gradient is drawn in each theme, with the text that belongs to it", async ({ page }) => {
  await page.goto(`${BASE}/docs/tokens/color/`, { waitUntil: "networkidle" });
  for (const name of NAMES) {
    const samples = page.locator(`.gradient-samples .psi-gradient-${name}`);
    await expect(samples).toHaveCount(THEMES.length);
    for (const theme of THEMES) {
      const sample = page.locator(`.gradient-samples .psi-gradient-${name}[data-psi-theme="${theme}"]`);
      await expect(sample).toHaveCSS("background-image", /^linear-gradient\(/);
      const variable = `--psi-${resolved(theme).gradients[name]!.text.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}`;
      const drawn = await sample.evaluate((el, name) => {
        const probe = el.appendChild(document.createElement("i"));
        probe.style.color = `var(${name})`;
        const want = getComputedStyle(probe).color;
        probe.remove();
        return { want, got: [...el.children].map((c) => getComputedStyle(c).color) };
      }, variable);
      expect(drawn.got, `${name} ${theme}`).toEqual([drawn.want, drawn.want]);
    }
  }
  expect(await runAxe(page)).toEqual([]);
});
