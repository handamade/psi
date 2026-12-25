import { test, expect, type Page } from "@playwright/test";
import { chromiumOnly, TOOL } from "./engines";

/** D184: Spinner. What is spoken is read from Chromium's accessibility tree;
 * where the loader sits needs layout. No screenshots. */

const open = (page: Page, id: string) =>
  page.goto(`/iframe.html?id=feedback-spinner--${id}&globals=theme:light`, { waitUntil: "networkidle" });

for (const [story, regions] of [["speaks", 1], ["speaks-through-provider", 2]] as const) {
  test(`${story}: each text is said once, politely, and leaves @interaction`, async ({ page }) => {
    chromiumOnly(TOOL.tree);
    await page.clock.install();
    await open(page, story);
    await page.clock.pauseAt(Date.now() + 60_000);
    const live = page.locator("[aria-live]");
    const spoken = async () => (await live.allTextContents()).join("");
    for (const text of ["Reading the card…", "Checking the card…"]) {
      await page.getByRole("button", { name: "Next step" }).click();
      await expect(live).toHaveCount(regions);
      expect(await spoken()).toBe("");
      await expect.poll(async () => { await page.clock.runFor(20); return spoken(); }, { intervals: [50] }).toBe(text);
      const cdp = await page.context().newCDPSession(page);
      const { nodes } = await cdp.send("Accessibility.getFullAXTree");
      const politeness = nodes.filter((n) => !n.ignored).flatMap((n) => (n.properties ?? []).filter((p) => p.name === "live").map((p) => p.value.value));
      expect(politeness).toContain("polite");
      await expect.poll(async () => { await page.clock.runFor(200); return spoken(); }, { intervals: [50] }).toBe("");
    }
  });
}

test("the loader sits on the middle of the first line, and takes its colour @interaction", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page, "in-place");
  const rows = await page.locator("[data-psi-spinner]").evaluateAll((els) =>
    els.map((el) => {
      const svg = el.querySelector("svg")!;
      const text = el.querySelector("span")!;
      const range = document.createRange();
      range.selectNodeContents(text);
      const line = range.getClientRects()[0]!;
      const r = svg.getBoundingClientRect();
      return {
        alone: text.className !== "",
        off: r.top + r.height / 2 - (line.top + line.height / 2),
        width: r.width,
        same: getComputedStyle(svg.querySelector("line")!).stroke === getComputedStyle(text).color,
      };
    }),
  );
  expect(rows).toHaveLength(7);
  for (const row of rows) {
    expect.soft(row.same).toBe(true);
    if (!row.alone) expect.soft(Math.abs(row.off)).toBeLessThanOrEqual(1);
    expect.soft([12, 16]).toContain(row.width);
  }
});

test("a list of them does not make the page taller than its scroller @interaction", async ({ page }) => {
  await open(page, "in-scroller");
  const [content, view] = await page.evaluate(() => [document.documentElement.scrollHeight, document.documentElement.clientHeight]);
  expect(content).toBe(view);
});
