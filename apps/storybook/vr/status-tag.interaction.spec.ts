import { test, expect } from "@playwright/test";
import { NO_FORCED_COLOURS, notIn } from "./engines";

/** D173 — a StatusTag beside text sits on the text's baseline by its word, not
 * by its shape, and its word stays centred in the tag. No screenshots, so it
 * passes on macOS as well as CI. */
test("the word shares the baseline of the text beside it, with and without a shape @interaction", async ({ page }) => {
  await page.goto("/iframe.html?id=components-statustag--sizes&globals=theme:light", { waitUntil: "networkidle" });
  const measured = await page.locator("[data-psi-status-tag]").evaluateAll((tags) => {
    /** A 0-size inline-block sits with its bottom edge on the baseline. */
    const baseline = (parent: Element) => {
      const probe = document.createElement("span");
      probe.style.cssText = "display: inline-block; width: 0; height: 0";
      parent.append(probe);
      const y = probe.getBoundingClientRect().bottom;
      probe.remove();
      return y;
    };
    return tags.flatMap((tag) => [true, false].map((shape) => {
      const line = document.createElement("div");
      line.style.cssText = "font-size: 14px; line-height: 20px";
      line.append("Checked ", tag.cloneNode(true));
      document.body.append(line);
      const copy = line.querySelector("[data-psi-status-tag]")!;
      if (!shape) copy.querySelector("svg")!.remove();
      const label = copy.lastElementChild!;
      const word = document.createElement("span");
      word.append(...label.childNodes);
      label.append(word);
      const box = copy.getBoundingClientRect();
      const text = label.getBoundingClientRect();
      const result = {
        off: Math.abs(baseline(line) - baseline(word)),
        uncentred: Math.abs((text.top - box.top) - (box.bottom - text.bottom)),
        height: box.height,
      };
      line.remove();
      return result;
    }));
  });
  expect(measured).toHaveLength(32);
  for (const { off, uncentred, height } of measured) {
    expect(off).toBeLessThan(0.1);
    expect(uncentred).toBeLessThan(0.1);
    expect([20, 24]).toContain(height);
  }
});

/** The browser does not force the colour of an svg that sets its own. */
for (const colorScheme of ["light", "dark"] as const) {
  test(`every shape takes the forced text colour in ${colorScheme} forced colours @interaction`, async ({ page }) => {
    notIn(["webkit"], NO_FORCED_COLOURS);
    await page.emulateMedia({ forcedColors: "active", colorScheme });
    for (const story of ["statuses", "glyphs"]) {
      await page.goto(`/iframe.html?id=components-statustag--${story}&globals=theme:light`, { waitUntil: "networkidle" });
      const shapes = await page.locator("svg[data-status]").evaluateAll((svgs) =>
        svgs.map((svg) => [getComputedStyle(svg).color, getComputedStyle(svg.parentElement!).color]),
      );
      expect(shapes.length).toBeGreaterThan(7);
      for (const [shape, text] of shapes) expect(shape).toBe(text);
    }
  });
}
