import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { storyFinished } from "./story-finished";

// D167: without this, Playwright runs one file's tests in one worker, so this
// file's ~1270 screenshots ran serially on 1 of the 4 workers (14.5 of 17.8 min
// on 2026-12-08) while the interaction specs finished on the other 3. Every
// test opens its own page, so the order they run in cannot reach a pixel.
test.describe.configure({ mode: "parallel" });

interface IndexEntry { id: string; type: string; title: string; tags?: string[]; }
// Root package.json has "type": "module", so this spec runs as ESM under Playwright's
// loader — __dirname isn't defined there. Use import.meta.dirname (Node 20.11+) instead.
const index = JSON.parse(
  readFileSync(join(import.meta.dirname, "../storybook-static/index.json"), "utf8"),
) as { entries: Record<string, IndexEntry> };

// A story tagged `no-vr` has nothing to look at (D180): an interaction spec drives it.
const stories = Object.values(index.entries).filter((e) => e.type === "story" && !e.tags?.includes("no-vr"));
// D41 matrix: component stories in light+ember; token-docs pages in all 4 themes.
const themesFor = (e: IndexEntry) =>
  e.title.toLowerCase().includes("tokens") ? ["light", "dark", "acme", "ember"] : ["light", "ember"];

for (const s of stories) {
  for (const theme of themesFor(s)) {
    test(`${s.id} @ ${theme}`, async ({ page }) => {
      // `vr:true` tells play functions they run for the camera (tooltip
      // stories open their bubbles only then — HAN-39).
      await page.goto(`/iframe.html?id=${s.id}&globals=theme:${theme};vr:true`, { waitUntil: "networkidle" });
      await storyFinished(page);
      if (s.id.startsWith("components-tooltip") && !s.id.startsWith("components-tooltip--at-a-point")) {
        // Tooltip stories open the bubble via a play fn (hover + 150ms delay);
        // wait for it deterministically instead of racing the fixed settle below.
        // PointTooltip's stories (D165) render open at once, and its bubble is
        // aria-hidden with no role, so they take the plain settle.
        await page.waitForSelector('[role="tooltip"]', { state: "visible", timeout: 5000 });
      }
      if (s.id.startsWith("components-combobox--open-")) {
        // D130: these stories open their list from a vr-only play fn; wait for
        // the popup rather than racing the settle below.
        await page.waitForFunction(() =>
          document.querySelector("[data-psi-combobox-popup]")?.matches(":popover-open"),
        );
      }
      if (s.id === "integrations-ui-sdk--select-open") {
        // D146: defaultOpen shows the popup as a popover; wait for it, not the settle.
        await page.waitForFunction(() =>
          document.querySelector('[data-slot="select-content"]')?.matches(":popover-open"),
        );
      }
      // D169: each opens something, or waits for an export, from a vr-only play fn.
      const opened = {
        "patterns-table-toolbar--menu-open": "[popover]:popover-open",
        "patterns-table-toolbar--export-refused": '[role="alert"]',
        "patterns-table-toolbar--columns-open": "dialog[open]",
      }[s.id];
      if (opened) await page.waitForSelector(opened, { state: "visible", timeout: 5000 });
      if (/^components-date-?(range-?)?picker--open/.test(s.id)) {
        // D203: a vr-only play fn opens the calendar.
        await page.waitForSelector("[data-psi-popover]:popover-open", { state: "visible", timeout: 5000 });
      }
      await page.waitForTimeout(250); // fonts/HMR-free settle
      await expect(page).toHaveScreenshot(`${s.id}--${theme}.png`, { fullPage: true });
    });
  }
}
