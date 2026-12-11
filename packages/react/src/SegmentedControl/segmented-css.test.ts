import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const css = readFileSync(join(import.meta.dirname, "segmented.module.css"), "utf8");
/** The declarations of every rule whose selector list is exactly `selector`, joined. */
const rules = (selector: string, source = css): string => {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+");
  return [...source.matchAll(new RegExp(`(?:^|[}{])\\s*${escaped}\\s*\\{([^}]*)\\}`, "gm"))].map((m) => m[1]).join("\n");
};

describe("segmented.module.css (D174)", () => {
  for (const row of ["24", "default"]) {
    const cls = row === "24" ? ".size24" : ".sizeDefault";
    it(`${cls} reads its row's inset and border, and draws the rest of the line as an inset ring`, () => {
      const r = rules(cls);
      expect(r).toContain(`padding: var(--psi-segmented-${row}-inset);`);
      expect(r).toContain(`border-width: var(--psi-segmented-${row}-line-width);`);
      expect(r).toContain(
        `box-shadow: inset 0 0 0 calc(var(--psi-border-width) - var(--psi-segmented-${row}-line-width)) var(--psi-segmented-border);`,
      );
    });
  }

  it("leaves the 32 and 40 rows to the track's own inset and border", () => {
    for (const cls of [".size32", ".size40"]) {
      expect(rules(cls)).not.toMatch(/padding:|border-width:|box-shadow:/);
    }
  });

  it("in forced colours, which drop the ring, draws it as an inset outline that takes no room", () => {
    const forced = /@media \(forced-colors: active\) \{([\s\S]*)\}\s*$/.exec(css)?.[1] ?? "";
    for (const [cls, row] of [[".size24", "24"], [".sizeDefault", "default"]]) {
      const ring = `var(--psi-border-width) - var(--psi-segmented-${row}-line-width)`;
      const r = rules(cls, forced);
      expect(r).toContain(`outline: calc(${ring}) solid;`);
      expect(r).toContain(`outline-offset: calc((${ring}) * -1);`);
      expect(r).not.toMatch(/border-width:/);
    }
  });
});
