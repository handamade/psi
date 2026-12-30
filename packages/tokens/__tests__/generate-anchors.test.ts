import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { differenceCiede2000, formatHex, interpolate } from "culori";
import { describe, expect, it } from "vitest";

import { componentVars } from "../src/components/registry.js";
import * as matrix from "../src/contrast-matrix.js";
import { directionPairs, sideButtonPairs } from "../src/direction.js";
import * as builders from "../src/dsl/builders.js";
import { deriveTheme, type DerivedPair } from "../src/generate/derive.js";
import { serializeCustomerTheme, serializeThemeScript } from "../src/generate/serialize.js";
import { contrastOf, hexFor, parseColor } from "../src/generate/solve.js";
import { CHROMA_WORDS, isBrandVector, type BrandAnchors, type BrandVector } from "../src/generate/types.js";
import { buildThemeCss } from "../src/theme/index.js";

/** D236: a brand that brings its own colours. */

const PAIRS = [
  ...matrix.wcagAAPairs, ...matrix.componentLabelPairs, ...matrix.nonTextPairs, ...matrix.alertTextPairs,
  ...matrix.solidNeutralPairs, ...matrix.tintSeparationPairs, ...directionPairs, ...sideButtonPairs,
];
const PLAIN: BrandVector = { hue: 260, chroma: "vivid", mode: "light", radius: 8, name: "own-colors" };
const brand = (anchors: BrandAnchors): BrandVector => ({ ...PLAIN, anchors });
const of = (hex: string) => {
  const { l, c, h } = parseColor(hex)!;
  return { l, c, h: h ?? 0 };
};
const failures = (pair: DerivedPair) =>
  (["light", "dark"] as const).flatMap((m) =>
    matrix.checkContrast(pair[m].resolved, PAIRS).filter((r) => !r.pass).map((r) => `${m} ${r.fg}/${matrix.describeBackground(r)} ${r.ratio}`),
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

  it("keeps an accent that is on the very limit, which rounding took under it", () => {
    const tint = { paper: { c: 0.1406623587667301, h: 134.71655091956097 }, ink: { c: 0.1175594208843817, h: 25.424164564080613 } };
    const own = { l: 0.4882328917683255, c: 0.21906358507418242, h: 242.00921014044863 };
    expect(failures(deriveTheme(brand({ accent: own, ...tint })))).toEqual([]);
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
      const own = { accent: { l: next(), ...tint() }, paper: tint(), ink: tint() };
      // Every fourth brings no accent, and the next no paper.
      const v = brand({ ...own, ...(i % 4 === 0 && { accent: undefined }), ...(i % 4 === 1 && { paper: undefined }) });
      expect(isBrandVector(v)).toBe(true);
      const pair = deriveTheme(v);
      expect(failures(pair), JSON.stringify(v.anchors)).toEqual([]);
      for (const m of ["light", "dark"] as const) {
        // Up and down that are hard to tell apart are a warning (D194).
        expect(buildThemeCss("own", pair[m].customerTheme).warnings.filter((w) => w.includes("market")), JSON.stringify(v.anchors)).toEqual([]);
      }
    }
  }, 30_000);

  it("reads for black, white and grey", () => {
    for (const l of [0, 0.5, 1]) {
      const grey = { c: 0, h: 0 };
      expect(failures(deriveTheme(brand({ accent: { l, ...grey }, paper: grey, ink: grey }))), `l ${l}`).toEqual([]);
    }
  });
});

/** What a stack of tokens draws, topmost first. */
type Resolved = DerivedPair["light"]["resolved"];
const drawn = (r: Resolved, ...stack: string[]) =>
  stack.reduceRight((below, name) => matrix.compositeHex(r[name]!.hex, r[name]!.oklch.alpha ?? 1, below), r.bgPrimary!.hex);
/** A colour written `rgb(r g b / a)`, over another. */
const over = (value: string, below: string) => {
  const [r, g, b, a] = value.match(/[\d.]+/g)!.map(Number);
  return matrix.compositeHex(formatHex({ mode: "rgb", r: r! / 255, g: g! / 255, b: b! / 255 })!, a!, below);
};
const hueGap = (a: number, b: number) => Math.abs(((a - b + 540) % 360) - 180);
const SURFACES = [["bgPrimary"], ["bgSecondary"], ["fillNeutral3"], ["fillTintAccent", "bgSecondary"]];

describe("a tint over a page of another hue", () => {
  /** An accent, and a paper and an ink of every hue around it. */
  const cases = [20, 110, 200, 290].flatMap((h) =>
    [0, 60, 120, 180, 240, 300].map((turn) => {
      const tint = { c: 0.08, h: (h + turn) % 360 };
      return { h, turn, pair: deriveTheme(brand({ accent: { l: 0.55, c: 0.12, h }, paper: tint, ink: tint })) };
    }));
  const parts = ["button-accent-subtle-bg-hover", "button-accent-subtle-bg-active"];
  /** How much of the accent's tint a part draws, which a formula of that tint says. */
  const shareOf = (own: Record<string, string>, part: string) => {
    const found = /^oklch\(from var\(--psi-(?:fill-tint-accent|chip-selected-bg-active)\) l c h \/ calc\(alpha \* ([\d.]+)\)\)$/.exec(own[part]!);
    if (!found) throw new Error(`${part} is ${own[part]}`);
    return Number(found[1]);
  };
  const shared = (r: Resolved, share: number, below: string) =>
    matrix.compositeHex(r.fillTintAccent!.hex, r.fillTintAccent!.oklch.alpha! * share, below);

  it.each(["light", "dark"] as const)("has the accent's hue and is no grey, in %s, at rest, hovered and pressed", (m) => {
    for (const { h, turn, pair } of cases) {
      const { resolved: r, customerTheme } = pair[m];
      for (const surface of ["bgPrimary", "bgSecondary"]) {
        const all = { rest: drawn(r, "fillTintAccent", surface),
          ...Object.fromEntries(parts.map((p) => [p, over(customerTheme.componentOverrides![p]!, r[surface]!.hex)])),
          chip: shared(r, shareOf(customerTheme.componentOverrides!, "chip-selected-bg"), r[surface]!.hex) };
        for (const [state, hex] of Object.entries(all)) {
          const seen = of(hex);
          const where = `accent ${h}, page ${turn} away, ${state} on ${surface}: ${hex}`;
          // As 12% of the accent's text colour this was as low as 0.001.
          expect(seen.c, where).toBeGreaterThanOrEqual(state === "chip" ? 0.025 : 0.03);
          expect(hueGap(seen.h, h), where).toBeLessThan(state === "chip" ? 35 : 30);
        }
      }
    }
  });

  it.each(["light", "dark"] as const)("holds for the status colors too, in %s", (m) => {
    for (const { h, turn, pair } of cases) {
      for (const [name, hue] of [["Success", 155], ["Warning", 75], ["Danger", 25]] as const) {
        const seen = of(drawn(pair[m].resolved, `fillTint${name}`));
        const where = `${name}, page ${(h + turn) % 360}`;
        expect(seen.c, where).toBeGreaterThanOrEqual(0.025);
        expect(hueGap(seen.h, hue), where).toBeLessThan(35);
      }
    }
  });

  it.each(["light", "dark"] as const)("carries the label of a subtle button in every state and place, in %s", (m) => {
    const SHARE = { accent: { rest: 1, hover: 0.85, active: 0.7 }, danger: { rest: 1, hover: 0.7, active: 0.55 } };
    for (const { h, turn, pair } of cases) {
      const { resolved: r, customerTheme: { componentOverrides: own } } = pair[m];
      for (const name of ["accent", "danger"] as const) {
        const label = name === "accent" || own!["button-danger-subtle-fg"] ? r[`fg${name === "accent" ? "Accent" : "Danger"}OnTint`]! : r.fgDanger!;
        for (const [state, share] of Object.entries(SHARE[name])) {
          if (state !== "rest") expect(componentVars.button![`${name}-subtle-fg-${state}`]).toContain(` ${Math.round(share * 100)}%`);
          const ink = formatHex(interpolate([r.fgPrimary!.hex, label.hex], "oklab")(share))!;
          for (const surface of SURFACES) {
            const under = drawn(r, ...surface);
            const ground = state === "rest"
              ? matrix.compositeHex(r[name === "accent" ? "fillTintAccent" : "fillTintDanger"]!.hex, r.fillTintAccent!.oklch.alpha!, under)
              : over(own![`button-${name}-subtle-bg-${state}`]!, under);
            expect(contrastOf(ink, ground), `${name} ${state} on ${surface}, accent ${h}, page ${turn} away`).toBeGreaterThanOrEqual(4.5);
          }
        }
      }
    }
  });

  it.each(["light", "dark"] as const)("lets any text and tag be read on a selected card, in %s", (m) => {
    for (const { h, turn, pair } of cases) {
      const { resolved: r, customerTheme } = pair[m];
      const card = shared(r, shareOf(customerTheme.componentOverrides!, "card-selected-bg"), r.bgPrimary!.hex);
      for (const [fg, ...on] of [["fgPrimary"], ["fgSecondary"], ["fgAccent"], ...["Success", "Warning", "Danger", "Accent"].map((s) => [`fg${s}OnTint`, `fillTint${s}`])]) {
        const ground = on.reduceRight((below, name) => matrix.compositeHex(r[name]!.hex, r[name]!.oklch.alpha ?? 1, below), card);
        const ink = matrix.compositeHex(r[fg!]!.hex, r[fg!]!.oklch.alpha ?? 1, ground);
        expect(contrastOf(ink, ground), `${fg} on ${on}, accent ${h}, page ${turn} away`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it("carries the label of a chosen chip in every state, on a selected card too", () => {
    // Pressed, it is the tint itself.
    expect(componentVars.chip!["selected-bg-active"]).toBe("var(--psi-fill-tint-accent)");
    for (const { h, turn, pair } of cases) {
      for (const m of ["light", "dark"] as const) {
        const { resolved: r, customerTheme: { componentOverrides: own } } = pair[m];
        expect(own).not.toHaveProperty("chip-selected-bg-active");
        const grounds = [...SURFACES.map((s) => drawn(r, ...s)), shared(r, shareOf(own!, "card-selected-bg"), r.bgPrimary!.hex)];
        for (const share of [shareOf(own!, "chip-selected-bg"), shareOf(own!, "chip-selected-bg-hover"), 1]) {
          for (const ground of grounds) {
            expect(contrastOf(r.fgAccentOnTint!.hex, shared(r, share, ground)), `${m}, ${share} on ${ground}, accent ${h}, page ${turn} away`).toBeGreaterThanOrEqual(4.5);
          }
        }
      }
    }
  });

  it("leaves the edge of a box to check at 3:1 on a selected row, in dark", () => {
    for (const { h, turn, pair } of cases) {
      const r = pair.dark.resolved;
      const row = drawn(r, "fillTintAccent", "bgSecondary");
      const edge = matrix.compositeHex(r.borderControl!.hex, r.borderControl!.oklch.alpha!, row);
      expect(contrastOf(edge, row), `accent ${h}, page ${turn} away`).toBeGreaterThanOrEqual(3);
    }
  });

  it("shows on a selected row, and answers the pointer there", () => {
    const apart = differenceCiede2000();
    for (const { h, turn, pair } of cases) {
      for (const m of ["light", "dark"] as const) {
        const { resolved: r, customerTheme } = pair[m];
        const row = drawn(r, "fillTintAccent", "bgSecondary");
        const button = drawn(r, "fillTintAccent", "fillTintAccent", "bgSecondary");
        const hovered = over(customerTheme.componentOverrides!["button-accent-subtle-bg-hover"]!, row);
        const where = `${m}, accent ${h}, page ${turn} away`;
        // Two colors 2 apart are just seen to differ, side by side.
        expect(apart(row, button), where).toBeGreaterThanOrEqual(2);
        expect(apart(button, hovered), where).toBeGreaterThanOrEqual(0.5);
      }
    }
  });

  it("builds a theme for the accents that a pressed chip was too strong for", () => {
    for (const hex of ["#9146ff", "#5c35a4", "#7c27e9"]) {
      const pair = deriveTheme(brand({ accent: of(hex) }));
      for (const m of ["light", "dark"] as const) expect(() => buildThemeCss("own", pair[m].customerTheme), `${hex} ${m}`).not.toThrow();
    }
  });

  it("builds without a warning of a color the build cannot read, or had to clamp", () => {
    for (const m of ["light", "dark"] as const) {
      const { warnings } = buildThemeCss("own", cases[3]!.pair[m].customerTheme);
      expect(warnings.filter((w) => w.includes("cannot compute"))).toEqual([]);
      expect(warnings.filter((w) => /^fillTint(Accent|Success|Warning|Danger)/.test(w) || w.startsWith("border"))).toEqual([]);
    }
  });
});

describe("the dark surfaces of a brand's own ink", () => {
  const HUES = [0, 45, 90, 135, 180, 225, 270, 315];
  const darks = HUES.map((h) => deriveTheme(brand({ ink: { c: 0.06, h } })).dark.resolved);

  it("carry it: the page, what is raised and the lines", () => {
    darks.forEach((r, i) => {
      for (const name of ["bgPrimary", "bgSecondary", "fillNeutral3", "fillNeutral6"]) {
        const seen = of(r[name]!.hex);
        expect(seen.c, `${name}, ink ${HUES[i]}`).toBeGreaterThanOrEqual(0.024);
        expect(hueGap(seen.h, HUES[i]!), `${name}, ink ${HUES[i]}`).toBeLessThan(12);
      }
      for (const name of ["borderNeutral", "borderStrong"]) {
        const seen = of(drawn(r, name));
        expect(seen.c, `${name}, ink ${HUES[i]}`).toBeGreaterThanOrEqual(0.02);
        expect(hueGap(seen.h, HUES[i]!), `${name}, ink ${HUES[i]}`).toBeLessThan(15);
      }
      // Still a dark theme.
      expect(of(r.bgPrimary!.hex).l).toBeLessThan(0.21);
    });
  });

  it("can be told apart, 45° from each other", () => {
    const apart = differenceCiede2000();
    darks.forEach((r, i) => expect(apart(r.bgPrimary!.hex, darks[(i + 1) % darks.length]!.bgPrimary!.hex), `ink ${HUES[i]}`).toBeGreaterThanOrEqual(5));
  });

  it("are Psi's formulas for a brand without an ink", () => {
    const { overrides } = deriveTheme(brand({ accent: of("#1966e1") })).dark.customerTheme;
    expect(overrides).not.toHaveProperty("bgPrimary");
  });
});

describe("a brand without colors of its own", () => {
  /** Every colour and formula of 40 brands, as `main` made them before D236. A change to Psi's own dark or
   * light theme moves this too: check that it was meant, then write the new value here. */
  const BEFORE = "8f4b8a92ed72f3416052071e29cca7d520b7f06525c7e32893a382c601789348";
  it("gives the theme it gave before, byte for byte", () => {
    const hash = createHash("sha256");
    for (let hue = 0; hue < 360; hue += 45) {
      for (const chroma of CHROMA_WORDS) {
        const pair = deriveTheme({ hue, chroma, mode: "light", radius: 8, name: "before" });
        hash.update(JSON.stringify([pair.light.customProperties, pair.dark.customProperties, serializeCustomerTheme(pair).source]));
      }
    }
    expect(hash.digest("hex")).toBe(BEFORE);
  }, 30_000);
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
    expect(imported).toEqual(["buildThemeCss", "cap", "ref", "scale", "set", "slot", "token"]);
  });

  it("carries an accent of each member into the registry form as well", () => {
    const { source } = serializeCustomerTheme(pair);
    expect(source).toContain("brandAccentDark");
    expect(hexFor(pair.dark.customerTheme.palette.brandAccentDark.l, 0.15322, 60.43)).toMatch(/^#/);
  });
});
