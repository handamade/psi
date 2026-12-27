import { test, expect } from "@playwright/test";

/** D212 — Tag, StatusTag and Count are as wide as their label in a flex column and
 * in a grid, which stretched them. jsdom does no layout. No screenshots, so it
 * passes on macOS as well as CI. */

const STORY = "/iframe.html?id=components-tag--own-width&globals=theme:light";
const widths = () =>
  [...document.querySelectorAll("[data-layout]")].map((box) => ({
    layout: (box as HTMLElement).dataset.layout!,
    box: box.getBoundingClientRect().width,
    parts: [...box.children].map((part) => {
      const at = part.getBoundingClientRect();
      const text = document.createTreeWalker(part, NodeFilter.SHOW_TEXT);
      let right = 0;
      while (text.nextNode()) {
        // A hidden word takes no room.
        if (text.currentNode.parentElement!.closest(".psi-sr-only")) continue;
        const label = document.createRange();
        label.selectNodeContents(text.currentNode);
        right = Math.max(right, label.getBoundingClientRect().right);
      }
      return { width: at.width, height: at.height, labelRuns: Math.max(0, right - at.right) };
    }),
  }));

test("a Tag, a StatusTag and a Count have one width in every layout @interaction", async ({ page }) => {
  await page.goto(STORY, { waitUntil: "networkidle" });
  const all = await page.evaluate(widths);
  expect(all.map((b) => b.layout)).toEqual(["block", "row", "column", "grid", "block", "row", "column", "grid"]);
  for (const group of [all.slice(0, 4), all.slice(4)]) {
    for (const box of group) {
      expect(box.parts).toHaveLength(5);
      box.parts.forEach((part, i) => {
        expect(part.width, `${box.layout}, part ${i}`).toBeCloseTo(group[0]!.parts[i]!.width, 0);
        expect(part.labelRuns, `${box.layout}, part ${i}: the label stays inside`).toBeLessThan(0.5);
      });
    }
  }
  // A short label leaves room; a long one keeps to one line and passes the box, as in a block.
  expect(all[2]!.parts[0]!.width).toBeLessThan(100);
  expect(all[6]!.parts[0]!.width).toBeGreaterThan(all[6]!.box);
  expect(all[6]!.parts[0]!.height).toBe(24);
});

test("a width of the app's own still wins @interaction", async ({ page }) => {
  await page.goto(STORY, { waitUntil: "networkidle" });
  const all = await page.locator('[data-layout="column"], [data-layout="grid"]').evaluateAll((boxes) => {
    const own = document.createElement("style");
    own.textContent = ".own { inline-size: 100% }";
    document.head.append(own);
    // The two with short labels, 320px wide.
    return boxes.slice(0, 2).map((box) => [...box.children].map((part) => {
      part.classList.add("own");
      return part.getBoundingClientRect().width;
    }));
  });
  expect(all).toEqual([Array(5).fill(320), Array(5).fill(320)]);
});

test("an attention Count keeps its height in a row that stretches its items (D227) @interaction", async ({ page }) => {
  await page.goto("/iframe.html?id=components-count--in-stretched-row&globals=theme:light", { waitUntil: "networkidle" });
  const rows = await page.locator("[data-align]").evaluateAll((all) =>
    all.map((row) => {
      const [, tag, pill, bare] = [...row.children].map((el) => el.getBoundingClientRect());
      const at = row.getBoundingClientRect();
      return { align: (row as HTMLElement).dataset.align, row: at.height, pill: pill!.height, pillTop: pill!.top - at.top, tagTop: tag!.top - at.top, bare: bare!.height };
    }),
  );
  expect(rows.map((r) => [r.align, r.pill])).toEqual([["stretch", 16], ["center", 16], ["baseline", 16], ["grid", 16]]);
  // Where a Tag is: at the start. The bare number still fills the row, so it stays in its middle.
  for (const r of [rows[0]!, rows[3]!]) {
    expect(r.pillTop).toBe(r.tagTop);
    expect(r.bare).toBe(r.row);
  }
  // An app's own height still wins, and `auto` is the old look.
  const own = await page.locator('[data-align="stretch"] > *').nth(2).evaluate((el) => {
    const style = document.createElement("style");
    style.textContent = ".tall { block-size: 40px } .old { block-size: auto }";
    document.head.append(style);
    return ["tall", "old"].map((name) => {
      el.classList.add(name);
      const { height } = el.getBoundingClientRect();
      el.classList.remove(name);
      return height;
    });
  });
  expect(own).toEqual([40, 32]);
});
