import { deltaE } from "@handamade/psi-tokens/generate";
import { describe, expect, it } from "vitest";
import { allRows, contextFor } from "../src/colour/grid.js";
import { solvePick } from "../src/colour/solve.js";
import { token } from "../src/data/themes.js";
import { defaultState, psiSeriesPicks } from "../src/state/defaults.js";
import { paletteSnippet, recipeSnippet, snippetHeader } from "../src/state/snippets.js";
import { THEME_NAMES } from "../src/state/types.js";
import { decode, encode } from "../src/state/url.js";

describe("url", () => {
  it("round-trips a state, unicode names included", () => {
    const s = defaultState("dark");
    s.rows.push({ id: "r1", name: "türkis ✓", h: 190 });
    expect(decode(encode(s))).toEqual(s);
    expect(decode("#" + encode(s))).toEqual(s);
  });

  it("refuses garbage and other versions", () => {
    expect(decode("#not-base64!!")).toBeNull();
    expect(decode("")).toBeNull();
    const v2 = { ...defaultState(), v: 2 };
    expect(decode(encode(v2 as never))).toBeNull();
  });
});

describe("defaults", () => {
  for (const theme of THEME_NAMES) {
    it(`starts from Psi's series on ${theme}, within ΔE 0.5 of what ships`, () => {
      const picks = psiSeriesPicks(theme);
      const ctx = contextFor(theme, "chart", allRows(theme, [], "hue"));
      picks.forEach((p, i) => {
        const shipped = token(theme, `dataSeries${i + 1}`).hex;
        expect(deltaE(solvePick(p, ctx).hex, shipped)).toBeLessThan(0.5);
      });
    });
  }
});

describe("snippets", () => {
  const picks = [{ id: "a", name: "teal", h: 200, target: 4.5, chroma: 0.072 }, { id: "b", name: "my red", h: 25, target: 3, chroma: 0.072 }];
  const solved = [
    { l: 0.5123, c: 0.072, h: 200, hex: "#2e777b", contrast: 4.5, state: "ok" as const },
    { l: 0.6, c: 0.072, h: 25, hex: "#c5736c", contrast: 3, state: "ok" as const },
  ];
  const header = snippetHeader("light", "chart", { a: 1, b: 2, view: "tritanopia", deltaE: 7.14 });

  it("writes palette anchors in palettes/default.ts's shape", () => {
    expect(paletteSnippet(picks, solved, header)).toBe(
      "// colour lab — theme light, surface page + card, worst ΔE 7.1 (series 1 and 2, tritanopia)\n" +
      "teal: { l: 0.512, c: 0.072, h: 200 },\n" +
      "\"my red\": { l: 0.6, c: 0.072, h: 25 },\n",
    );
  });

  it("writes theme-independent recipes", () => {
    expect(recipeSnippet(picks, solved, header)).toBe(
      "// colour lab — theme light, surface page + card, worst ΔE 7.1 (series 1 and 2, tritanopia)\n" +
      "{ name: \"teal\", h: 200, target: 4.5, chroma: 0.072 },\n" +
      "{ name: \"my red\", h: 25, target: 3, chroma: 0.072 },\n",
    );
  });
});
