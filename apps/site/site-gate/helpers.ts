import type { Page } from "@playwright/test";
import { gatePorts } from "../../../tools/lib/gate-ports.mjs";

/** The same port playwright.config.ts serves dist/ on. */
export const BASE = `http://localhost:${gatePorts().site}`;

/** axe-core ships in the repo root's node_modules; addScriptTag resolves from cwd. */
export async function runAxe(page: Page) {
  await page.addScriptTag({ path: "node_modules/axe-core/axe.min.js" });
  return page.evaluate(async () => {
    // @ts-expect-error injected global
    // One exclusion, on the homepage: the contrast card shows an ink mixed to sit
    // under AA, because a failure is what that card is there to show. It is hidden
    // from assistive technology, and the ratio printed under it is text that passes.
    // WCAG 1.4.3 exempts incidental text of this kind. Nothing else is left out.
    const results = await axe.run({ exclude: ["[data-made-to-fail]"] }, { resultTypes: ["violations"] });
    return results.violations.map((v: { id: string; nodes: unknown[] }) => ({
      id: v.id,
      count: v.nodes.length,
    }));
  });
}
