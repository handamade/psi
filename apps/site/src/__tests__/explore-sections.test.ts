import { describe, expect, it } from "vitest";
import { componentPages } from "@handamade/psi-docs";

import { exploreMd, options, sections } from "../explore/sections";

describe("the explorer's sections", () => {
  it("has one for each docs page, in order", () => {
    expect(sections.map((s) => s.slug)).toEqual(componentPages.map((p) => p.slug));
  });

  it("gives every cell its own id", () => {
    const ids = sections.flatMap((s) => s.grid.cells.map((c) => c.id));
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("offers each size once, ascending, and each variant once", () => {
    expect(options.sizes).toEqual([...options.sizes].sort((a, b) => Number(a) - Number(b)));
    expect(options.sizes).toContain("32");
    expect(new Set(options.variants).size).toBe(options.variants.length);
  });

  it("writes every component into the twin", () => {
    const md = exploreMd();
    for (const p of componentPages) expect(md).toContain(`## [${p.title}](`);
    expect(md).toContain("`accent, 32`");
  });
});
