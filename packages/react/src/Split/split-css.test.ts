import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const css = readFileSync(join(import.meta.dirname, "split.module.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({
  selectors: m[1].split(",").map((s) => s.trim()),
  body: m[2],
}));

describe("split.module.css", () => {
  it("asks nothing of the page's root by what is in it: every page with these styles would pay for it", () => {
    // `:root:has(…) *` made a chart of 1,000 rows block the page twice as long while it loaded.
    const asks = rules.flatMap((r) => r.selectors).filter((s) => /(^|\s)(:root|html|body)[^\s>]*:has\(/.test(s));
    expect(asks).toEqual([]);
  });

  it.each([
    ["horizontal", "col-resize"],
    ["vertical", "row-resize"],
  ])("gives the page a %s split's cursor by the mark on its root, over any other", (orientation, cursor) => {
    const root = `:root[data-psi-split-dragging="${orientation}"]`;
    const rule = rules.find((r) => r.selectors.includes(`${root} *`));
    expect(rule?.selectors).toContain(root);
    expect(rule?.body).toMatch(new RegExp(`cursor:\\s*${cursor} !important`));
  });

  it("selects no text on the page during a drag", () => {
    expect(rules.find((r) => r.selectors.includes(":root[data-psi-split-dragging]"))?.body).toMatch(/user-select:\s*none/);
  });
});
