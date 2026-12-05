import { contrastOf, deltaE, hexFor } from "@handamade/psi-tokens/generate";
import { describe, expect, it } from "vitest";
import { allRows, contextFor } from "../src/colour/grid.js";
import { solvePick } from "../src/colour/solve.js";
import { direction, surfaceHexes, token } from "../src/data/themes.js";
import { defaultState, psiSeriesPicks } from "../src/state/defaults.js";
import { paletteSnippet, recipeSnippet, snippetHeader } from "../src/state/snippets.js";
import { THEME_NAMES } from "../src/state/types.js";
import { decode, encode } from "../src/state/url.js";
import { parseSteps } from "../src/views/TopBar.js";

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
      const ctx = contextFor(theme, "chart", allRows(theme, [], "hue", picks));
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
  const surfaces = surfaceHexes("light", "chart");

  it("writes palette anchors in palettes/default.ts's shape, lightness rounded towards more contrast", () => {
    const text = paletteSnippet(picks, solved, header, "darker", surfaces);
    expect(text).toMatch(/^\/\/ colour lab — theme light, surface page \+ card, worst ΔE 7\.1 \(series 1 and 2, tritanopia\)\n/);
    expect(text).toContain("teal: { l: 0.512, c: 0.072, h: 200 },\n");
    expect(text).toContain("\"my red\": { l: ");
  });

  it("writes theme-independent recipes", () => {
    expect(recipeSnippet(picks, solved, header)).toBe(
      "// colour lab — theme light, surface page + card, worst ΔE 7.1 (series 1 and 2, tritanopia)\n" +
      "{ name: \"teal\", h: 200, target: 4.5, chroma: 0.072 },\n" +
      "{ name: \"my red\", h: 25, target: 3, chroma: 0.072 },\n",
    );
  });

  for (const theme of ["light", "dark"] as const) {
    it(`every anchor clears its pick's target on every surface (${theme})`, () => {
      const surf = surfaceHexes(theme, "chart");
      const dir = direction(theme);
      const ps = [25, 100, 155, 200, 260, 330].flatMap((h) =>
        [3, 4.5, 7].map((target) => ({ id: `${h}-${target}`, name: `p${h}-${target}`, h, target, chroma: "max" as const })));
      const ctx = contextFor(theme, "chart", allRows(theme, [], "hue", ps));
      const sol = ps.map((p) => solvePick(p, ctx));
      const lines = paletteSnippet(ps, sol, "", dir, surf).split("\n").filter(Boolean);
      expect(lines).toHaveLength(ps.length);
      lines.forEach((line, i) => {
        const m = /l: ([\d.]+), c: ([\d.]+), h: ([\d.]+)/.exec(line)!;
        const hex = hexFor(Number(m[1]), Number(m[2]), Number(m[3]));
        for (const s of surf) expect(contrastOf(hex, s)).toBeGreaterThanOrEqual(ps[i]!.target);
      });
    });
  }
});

describe("parseSteps", () => {
  it("sorts and de-duplicates", () => expect(parseSteps("4.5, 3, 4.5, 7")).toEqual([3, 4.5, 7]));
  it("needs two distinct steps", () => {
    expect(parseSteps("3")).toEqual([]);
    expect(parseSteps("3, 3")).toEqual([]);
    expect(parseSteps("")).toEqual([]);
  });
});
