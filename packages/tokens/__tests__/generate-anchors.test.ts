import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import * as matrix from "../src/contrast-matrix.js";
import * as builders from "../src/dsl/builders.js";
import { deriveTheme, type DerivedPair } from "../src/generate/derive.js";
import { serializeCustomerTheme, serializeThemeScript } from "../src/generate/serialize.js";
import { contrastOf, hexFor, parseColor } from "../src/generate/solve.js";
import { isBrandVector, type BrandAnchors, type BrandVector } from "../src/generate/types.js";
import { buildThemeCss } from "../src/theme/index.js";

/** D236: a brand that brings its own colours. */

const PAIRS = [...matrix.wcagAAPairs, ...matrix.componentLabelPairs, ...matrix.nonTextPairs, ...matrix.alertTextPairs];
const PLAIN: BrandVector = { hue: 260, chroma: "vivid", mode: "light", radius: 8, name: "own-colors" };
const brand = (anchors: BrandAnchors): BrandVector => ({ ...PLAIN, anchors });
const of = (hex: string) => {
  const { l, c, h } = parseColor(hex)!;
  return { l, c, h: h ?? 0 };
};
const failures = (pair: DerivedPair) =>
  (["light", "dark"] as const).flatMap((m) =>
    matrix.checkContrast(pair[m].resolved, PAIRS).filter((r) => !r.pass).map((r) => `${m} ${r.fg}/${r.bg} ${r.ratio}`),
  );

describe("isBrandVector and a brand's own colours", () => {
  const tint = { c: 0.05, h: 80 };
  it.each([
    ["none", undefined],
    ["an empty set", {}],
    ["one of them", { paper: tint }],
    ["one left undefined", { accent: undefined, paper: tint }],
    ["all three", { accent: { l: 0.6, ...tint }, paper: tint, ink: tint }],
  ])("takes %s", (_, anchors) => expect(isBrandVector({ ...PLAIN, anchors })).toBe(true));

  it.each([
    ["null", null],
    ["a list", [tint]],
    ["a color as text", { paper: "#fff" }],
    ["a role it does not have", { border: tint }],
    ["an accent without a lightness", { accent: tint }],
    ["a lightness over 1", { accent: { l: 1.2, ...tint } }],
    ["a chroma no screen has", { ink: { c: 2, h: 80 } }],
    ["a hue off the circle", { ink: { c: 0.1, h: 361 } }],
    ["not a number", { ink: { c: Number.NaN, h: 80 } }],
  ])("refuses %s", (_, anchors) => expect(isBrandVector({ ...PLAIN, anchors })).toBe(false));
});

describe("deriveTheme with a brand's own colours", () => {
  it("is what it was for a brand that brings none", () => {
    const themes = ({ light, dark }: DerivedPair) => JSON.stringify([light, dark]);
    expect(themes(deriveTheme(brand({})))).toBe(themes(deriveTheme(PLAIN)));
  });

  it("keeps an accent that can be a button, to the hex", () => {
    const pair = deriveTheme(brand({ accent: of("#1966e1") }));
    expect(pair.light.resolved.fillAccent.hex).toBe("#1966e1");
    expect(pair.dark.resolved.fillAccent.hex).toBe("#1966e1");
  });

  it("holds the brand's own accent to the limits themselves", () => {
    // White reads on these at 4.53, 4.54 and 4.62.
    for (const hex of ["#0078d4", "#767676", "#d83b01"]) {
      const pair = deriveTheme(brand({ accent: of(hex) }));
      expect([pair.light.resolved.fillAccent.hex, pair.dark.resolved.fillAccent.hex]).toEqual([hex, hex]);
    }
  });

  it("puts a dark label on an accent too light for a white one, in the member that keeps it", () => {
    const pair = deriveTheme(brand({ accent: of("#e88a2a") }));
    expect(pair.dark.resolved.fillAccent.hex).toBe("#e88a2a");
    expect(contrastOf(pair.dark.resolved.fgOnAccent.hex, "#ffffff")).toBeGreaterThan(15);
    // On the light page it is lost, so there it is darker, and its label white.
    expect(pair.light.resolved.fillAccent.hex).not.toBe("#e88a2a");
    expect(pair.light.resolved.fgOnAccent.hex).toBe("#ffffff");
  });

  it("moves only the lightness of an accent that cannot be a button, and lets it be seen", () => {
    const own = of("#f2c9e4");
    const pair = deriveTheme(brand({ accent: own }));
    for (const m of ["light", "dark"] as const) {
      const { palette, slots } = pair[m].customerTheme;
      const accent = palette[slots.accent];
      expect([accent.c, accent.h]).toEqual([own.c, own.h]);
      for (const on of ["bgPrimary", "bgSecondary"] as const) {
        expect(contrastOf(pair[m].resolved.fillAccent.hex, pair[m].resolved[on].hex), `${m} ${on}`).toBeGreaterThanOrEqual(3);
      }
    }
  });

  it("tints the light page with paper and its text with ink, and in the dark the other way round", () => {
    const pair = deriveTheme(brand({ paper: { c: 0.02, h: 80 }, ink: { c: 0.04, h: 300 } }));
    const hue = (m: "light" | "dark", token: string) => parseColor(pair[m].resolved[token].hex)!.h!;
    // A hex holds eight bits, so a pale colour's hue is only near what was asked.
    const near = (got: number, want: number) => expect(Math.abs(got - want), `${got}`).toBeLessThan(12);
    near(hue("light", "bgPrimary"), 80);
    near(hue("light", "fgPrimary"), 300);
    near(hue("dark", "bgPrimary"), 300);
    near(hue("dark", "fgPrimary"), 80);
  });

  it("keeps a page a page, however strong the paper", () => {
    const { palette } = deriveTheme(brand({ paper: { c: 0.3, h: 30 }, ink: { c: 0.3, h: 30 } })).light.customerTheme;
    expect(palette.brandCanvasLight.c).toBeLessThanOrEqual(0.03);
    expect(palette.brandInkLight.c).toBeLessThanOrEqual(0.05);
  });

  it("reads, whatever the three colors are", () => {
    let seed = 7;
    const next = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 40; i++) {
      const tint = () => ({ c: next() * 0.3, h: next() * 360 });
      const v = brand({ accent: { l: next(), ...tint() }, paper: tint(), ink: tint() });
      expect(isBrandVector(v)).toBe(true);
      expect(failures(deriveTheme(v)), JSON.stringify(v.anchors)).toEqual([]);
    }
  }, 30_000);

  it("reads for black, white and grey", () => {
    for (const l of [0, 0.5, 1]) {
      const grey = { c: 0, h: 0 };
      expect(failures(deriveTheme(brand({ accent: { l, ...grey }, paper: grey, ink: grey }))), `l ${l}`).toEqual([]);
    }
  });
});

describe("serializeThemeScript", () => {
  const pair = deriveTheme({ ...brand({ accent: of("#e88a2a"), paper: { c: 0.02, h: 250 }, ink: { c: 0.05, h: 266 } }), name: "night-ferry" });
  const built = (p: DerivedPair) =>
    [buildThemeCss(p.vector.name, p.light.customerTheme), buildThemeCss(`${p.vector.name}-dark`, p.dark.customerTheme)].map((t) => t.css);
  /** What the script writes, with the package's own functions in place of its import. */
  const run = (script: string) => {
    const files: Record<string, string> = {};
    const given = { ...builders, buildThemeCss, writeFileSync: (name: string, css: string) => (files[name] = css) };
    new Function(...Object.keys(given), script.replace(/^import .*$/gm, ""))(...Object.values(given));
    return files;
  };

  it("writes both members to one stylesheet, as buildThemeCss makes them from the pair", () => {
    expect(run(serializeThemeScript(pair))).toEqual({ "night-ferry.css": built(pair).join("\n") });
  });

  it("does so for a brand from a prompt too, with its fonts", () => {
    const plain = deriveTheme({ ...PLAIN, fonts: { sans: "Inter, sans-serif" } });
    expect(run(serializeThemeScript(plain))["own-colors.css"]).toBe(built(plain).join("\n"));
  });

  it("is a module Node can read, and imports all it uses", () => {
    const script = serializeThemeScript(pair);
    const dir = mkdtempSync(join(tmpdir(), "psi-script-"));
    try {
      const file = join(dir, "night-ferry.mjs");
      writeFileSync(file, script);
      execFileSync(process.execPath, ["--check", file]);
      expect(readFileSync(file, "utf8")).toBe(script);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
    const imported = script.match(/import \{ (.*) \} from "@handamade\/psi-tokens\/theme"/)![1].split(", ");
    expect(imported).toEqual(["buildThemeCss", "cap", "ref", "set", "slot", "token"]);
  });

  it("carries an accent of each member into the registry form as well", () => {
    const { source } = serializeCustomerTheme(pair);
    expect(source).toContain("brandAccentDark");
    expect(hexFor(pair.dark.customerTheme.palette.brandAccentDark.l, 0.15322, 60.43)).toMatch(/^#/);
  });
});
