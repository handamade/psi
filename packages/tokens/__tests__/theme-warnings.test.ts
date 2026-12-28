// D219 — a theme's check: a ratio that misses reads below its limit, every
// warning has a code and its parts, and a contrast warning says what cures it.
import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { alertTextPairs, belowLimit, checkContrast, wcagAAPairs } from "../src/contrast-matrix.js";
import { describeClosestPair } from "../src/generate/chart-series.js";
import { resolve } from "../src/dsl/resolver.js";
import { cap, set, slot, token } from "../src/dsl/builders.js";
import { mergeCustomerTheme } from "../src/themes/customers/index.js";
import { lightTheme } from "../src/themes/light.js";
import { buildThemeCss, THEME_WARNING_CODES, ThemeGateError, type CustomerTheme, type ThemeCure, type ThemeWarning } from "../src/theme/index.js";

const root = join(import.meta.dirname, "..", "..", "..");

/** A light theme on Psi's own page colour, whose accent is any hue. */
const brand = (h: number, c = 0.2, page = 0.96, over: Partial<CustomerTheme> = {}): CustomerTheme => ({
  palette: {
    ink: { l: 0.25, c: 0.02, h: 260 },
    page: { l: page, c: 0.005, h: 260 },
    brand: { l: 0.55, c, h },
    ok: { l: 0.55, c: 0.13, h: 160 },
    care: { l: 0.75, c: 0.15, h: 80 },
    stop: { l: 0.55, c: 0.2, h: 27 },
  },
  slots: { ink: "ink", canvas: "page", accent: "brand", success: "ok", warning: "care", danger: "stop" },
  ...over,
});
const accentAt = (l: number) => token({ from: slot.accent, l: set(l), c: cap(0.1) });

const contrast = (details: readonly ThemeWarning[]) => details.filter((d) => d.code === "contrast");
const merged = (theme: CustomerTheme, cure: ThemeCure): CustomerTheme => ({
  ...theme,
  overrides: { ...theme.overrides, ...cure.overrides },
  componentOverrides: { ...theme.componentOverrides, ...cure.componentOverrides },
});

describe("a number that misses its limit reads below it (D219)", () => {
  it("rounds as before, and down only where rounding would reach the limit", () => {
    expect(belowLimit(4.497, 4.5, 2)).toBe(4.49);
    expect(belowLimit(4.4999999, 4.5, 2)).toBe(4.49);
    expect(belowLimit(4.337, 4.5, 2)).toBe(4.34);
    expect(belowLimit(4.5, 4.5, 2)).toBe(4.5);
    expect(belowLimit(5.996, 4.5, 2)).toBe(6);
    expect(belowLimit(2.996, 3, 2)).toBe(2.99);
    expect(belowLimit(6.98, 7, 1)).toBe(6.9);
    // 1.1 * 100 is 110.00000000000001 in floating point.
    expect(belowLimit(1.0977, 1.1, 2)).toBe(1.09);
    expect(belowLimit(1.1976, 1.2, 2)).toBe(1.19);
  });

  it("no pair that fails is ever shown at its limit", () => {
    let hairs = 0;
    for (let l = 0.45; l < 0.6; l += 0.0005) {
      const resolved = resolve({ ...lightTheme, fgAccent: accentAt(l) }, brand(150).palette, brand(150).slots);
      for (const r of checkContrast(resolved, [...wcagAAPairs, ...alertTextPairs])) {
        if (r.pass) continue;
        expect(r.ratio).toBeLessThan(r.minRatio);
        if (r.ratio === 4.49) hairs++;
      }
    }
    expect(hairs).toBeGreaterThan(0);
  });

  it("two series a hair too close are not said to be ΔE 7.0 apart", () => {
    expect(describeClosestPair({ a: 1, b: 2, view: "normal", deltaE: 6.97 })).toContain("ΔE 6.9 apart");
  });
});

describe("fgAccent on the backgrounds of an alert (D219)", () => {
  it("passes on every page a light theme may have, whatever the accent", () => {
    for (const page of [1, 0.97, 0.96, 0.95, 0.94, 0.93]) {
      for (let h = 0; h < 360; h += 15) {
        for (const c of [0.05, 0.15, 0.25]) {
          const theme = brand(h, c, page);
          const def = mergeCustomerTheme(theme);
          const resolved = resolve(def, theme.palette, theme.slots);
          const missed = checkContrast(resolved, [...wcagAAPairs, ...alertTextPairs]).filter((r) => r.fg === "fgAccent" && !r.pass);
          expect(missed, `${page} ${h} ${c}`).toEqual([]);
          const l = def.fgAccent!.l;
          expect(l?.op === "set" && l.value >= 0.45 && l.value <= 0.48, `${page} ${h} ${c}`).toBe(true);
        }
      }
    }
    // 432 themes: 2.6 to 4.4 s on CI's runner, against a default of 5.
  }, 60_000);

  it("keeps the base's formula where it passes, and the theme's own always", () => {
    expect(mergeCustomerTheme(brand(150, 0.2, 1)).fgAccent).toEqual(lightTheme.fgAccent);
    const own = accentAt(0.52);
    expect(mergeCustomerTheme(brand(150, 0.2, 0.96, { overrides: { fgAccent: own } })).fgAccent).toMatchObject(own);
  });
});

describe("a warning says what cures it (D219)", () => {
  const link = brand(150, 0.2, 0.96, { overrides: { fgAccent: accentAt(0.485) } });

  it("a link in an alert: names the override, with a value that builds without the warning", () => {
    const { warnings, details } = buildThemeCss("link", link);
    const alerts = contrast(details).filter((d) => d.group === "alerts");
    expect(alerts.length).toBeGreaterThan(0);
    for (const d of alerts) {
      expect(d.cure?.overrides?.fgAccent).toBeDefined();
      expect(d.message).toMatch(/\(need 4\.5\); to cure it, set overrides\.fgAccent to token\(\{ from: slot\.accent, l: set\(0\.\d+\), c: set\(0\.\d+\) \}\)$/);
    }
    const after = buildThemeCss("link", merged(link, alerts[0]!.cure!));
    expect(after.warnings.filter((w) => w.includes("fgAccent"))).toEqual([]);
    expect(after.warnings.length).toBeLessThan(warnings.length);
  });

  it("a colour with an alpha: more of it", () => {
    const pale = brand(150, 0.2, 1, { overrides: { fgSecondary: token({ from: slot.ink, alpha: 0.64 }) } });
    const found = contrast(buildThemeCss("pale", pale).details).find((d) => d.fg === "fgSecondary" && d.cure);
    expect(found?.cure?.overrides?.fgSecondary?.alpha).toBeGreaterThan(0.64);
    const after = buildThemeCss("pale", merged(pale, found!.cure!));
    expect(contrast(after.details).filter((d) => d.fg === "fgSecondary")).toEqual([]);
  });

  it("a component's own text: an entry in componentOverrides", () => {
    const own = brand(150, 0.2, 1, { componentOverrides: { "table-up-fg": "var(--psi-fg-up)", "menu-item-fg-danger": "oklch(0.6 0.2 27)" } });
    let error: ThemeGateError | undefined;
    try { buildThemeCss("own", own); } catch (e) { error = e as ThemeGateError; }
    expect(error).toBeInstanceOf(ThemeGateError);
    const text = /set componentOverrides\["menu-item-fg-danger"\] to "(oklch\([^"]+\))"/.exec(error!.message)?.[1];
    expect(text).toBeDefined();
    expect(() => buildThemeCss("own", { ...own, componentOverrides: { ...own.componentOverrides, "menu-item-fg-danger": text! } })).not.toThrow();
  });

  it("a refused theme lists one cure for each colour, after its failures", () => {
    const refused = brand(150, 0.2, 0.96, { overrides: { fgAccent: accentAt(0.6) } });
    let message = "";
    try { buildThemeCss("refused", refused); } catch (e) { message = (e as Error).message; }
    expect(message).toMatch(/^refused theme failed its gates — \d+ contrast failures: /);
    expect(message.match(/set overrides\.fgAccent to/g)).toHaveLength(1);
    expect(message).toMatch(/ · to cure: set overrides\.fgAccent to token\(/);
  });

  it("several colours at once: the cures together build", () => {
    const two = brand(150, 0.2, 1, { overrides: { fgAccent: accentAt(0.6), fgSecondary: token({ from: slot.ink, alpha: 0.6 }) } });
    let error: ThemeGateError | undefined;
    try { buildThemeCss("two", two); } catch (e) { error = e as ThemeGateError; }
    expect(error!.cures).toHaveLength(2);
    expect(() => buildThemeCss("two", error!.cures.reduce(merged, two))).not.toThrow();
  });

  it("a market colour: under the preset that exchanges the two as well", () => {
    const pale = brand(150, 0.2, 1, { overrides: { fgUp: token({ from: slot.success, l: set(0.6), c: set(0.05) }) } });
    const found = contrast(buildThemeCss("pale-up", pale).details).filter((d) => d.group === "market");
    expect(found.map((d) => d.preset)).toEqual(expect.arrayContaining([undefined, "green-up", "red-up"]));
    for (const d of found) expect(d.cure?.overrides?.fgUp).toBeDefined();
    expect(contrast(buildThemeCss("pale-up", merged(pale, found[0]!.cure!)).details)).toEqual([]);
  });

  it("a colour that several parts take from one override: that override", () => {
    const own = brand(150, 0.2, 1, { componentOverrides: { "button-accent-fg": "var(--psi-fg-secondary)" } });
    let error: ThemeGateError | undefined;
    try { buildThemeCss("own", own); } catch (e) { error = e as ThemeGateError; }
    expect(error!.cures.map((c) => Object.keys(c.componentOverrides ?? {}))).toEqual([["button-accent-fg"]]);
    expect(() => buildThemeCss("own", merged(own, error!.cures[0]!))).not.toThrow();
  });

  it("colours made from one another: the first alone, and what is listed builds together", () => {
    const pale: CustomerTheme = {
      ...brand(260, 0.15, 0.2), base: "dark",
      palette: { ...brand(260, 0.15).palette, ink: { l: 0.93, c: 0.02, h: 260 }, page: { l: 0.2, c: 0.01, h: 260 } },
      overrides: { fgPrimary: token({ from: slot.ink, l: set(0.56), c: cap(0.05) }) },
    };
    let error: ThemeGateError | undefined;
    try { buildThemeCss("pale", pale); } catch (e) { error = e as ThemeGateError; }
    expect(Object.keys(error!.cures[0]!.overrides!)).toEqual(["fgPrimary"]);
    expect(error!.partial).toBe(false);
    expect(() => buildThemeCss("pale", error!.cures.reduce(merged, pale))).not.toThrow();
  });

  it("the page's own text on an AppShell's frame: its formula, not a component's entry", () => {
    const framed = brand(260, 0.15, 1, { componentOverrides: { "app-shell-frame-main-bg": "oklch(0.85 0.05 260)" } });
    let error: ThemeGateError | undefined;
    try { buildThemeCss("framed", framed); } catch (e) { error = e as ThemeGateError; }
    expect(error!.cures.length).toBeGreaterThan(0);
    for (const cure of error!.cures) expect(cure.componentOverrides).toBeUndefined();
    expect(() => buildThemeCss("framed", error!.cures.reduce(merged, framed))).not.toThrow();
  });

  it("a component's colour with an alpha: more of it", () => {
    const thin = brand(150, 0.2, 1, { componentOverrides: { "menu-item-fg": "rgb(0 0 0 / 0.5)" } });
    let error: ThemeGateError | undefined;
    try { buildThemeCss("thin", thin); } catch (e) { error = e as ThemeGateError; }
    expect(error!.cures[0]!.componentOverrides!["menu-item-fg"]).toMatch(/^oklch\(0 0 0 \/ 0\.[5-7]\d*\)$/);
    expect(() => buildThemeCss("thin", error!.cures.reduce(merged, thin))).not.toThrow();
  });

  it("says so when a colour has no cure", () => {
    let error: ThemeGateError | undefined;
    try { buildThemeCss("menu", brand(150, 0.2, 1, { componentOverrides: { "menu-bg": "#222" } })); } catch (e) { error = e as ThemeGateError; }
    expect(error!.partial).toBe(true);
    expect(error!.message).toContain(" · to cure some of these: set ");
  });

  it("a page nothing reads on is refused as before, with no cure", () => {
    let error: ThemeGateError | undefined;
    try { buildThemeCss("grey", brand(150, 0.2, 0.6)); } catch (e) { error = e as ThemeGateError; }
    expect(error!.chartFailures.length).toBeGreaterThan(0);
    expect(error!.cures).toEqual([]);
  });
});

describe("codes (D219)", () => {
  // Between them these give every code.
  const themes: CustomerTheme[] = [
    brand(150, 0.2, 0.96, { overrides: { fgAccent: accentAt(0.485) } }),
    brand(150, 0.37, 1, { palette: { ...brand(150).palette, brand: { l: 0.55, c: 0.37, h: 150 } } }),
    brand(150, 0.2, 1, { overrides: { fillTintNeutral: token({ from: slot.ink, alpha: 0.01, scopes: ["surface"] }) } }),
    brand(150, 0.2, 1, { overrides: { bgSecondary: token({ from: slot.canvas, l: set(0.9276), c: set(0.0058), h: set(264.53) }) } }),
    brand(150, 0.2, 1, { overrides: { dataUp: token({ from: slot.success, l: set(0.45), c: set(0.02) }), dataDown: token({ from: slot.success, l: set(0.46), c: set(0.02) }) } }),
    brand(150, 0.2, 1, { componentOverrides: { "button-accent-fg": "color-mix(in oklab, white 90%, red)" } }),
  ];
  const built = themes.map((theme, i) => buildThemeCss(`t${i}`, theme));

  it("each of the codes is one a theme can get, and there is no other", () => {
    expect([...new Set(built.flatMap((b) => b.details.map((d) => d.code)))].sort()).toEqual([...THEME_WARNING_CODES].sort());
  });

  it("details and warnings are one list", () => {
    for (const { warnings, details } of built) expect(details.map((d) => d.message)).toEqual(warnings);
    expect(buildThemeCss("clean", brand(260, 0.1, 1)).details.map((d) => d.message)).toEqual(buildThemeCss("clean", brand(260, 0.1, 1)).warnings);
  });

  it("the parts say what the text says", () => {
    for (const d of built.flatMap((b) => b.details)) {
      if (d.code === "contrast" || d.code === "tint-separation") {
        expect(d.ratio).toBeLessThan(d.minRatio);
        expect(d.message).toContain(`${d.fg} on ${[d.bg, ...(d.over ?? [])].join(" over ")} is ${d.ratio}`);
        expect(d.message).toContain(`(need ${d.minRatio})`);
      } else if (d.code === "chart-distance" || d.code === "market-distance") {
        expect(d.deltaE).toBeLessThan(d.minDeltaE);
        expect(d.message).toContain(d.a);
        expect(d.message).toContain(`${d.b} are ΔE ${d.deltaE.toFixed(1)} apart under ${d.view}`);
      } else {
        expect(d.message).toContain(d.token);
      }
    }
  });

  it("are listed on the Theming page and in llms.txt", () => {
    const files = ["packages/docs/guides/theming.mdx", "packages/tokens/llms.txt"].map((f) => readFileSync(join(root, f), "utf8"));
    for (const code of THEME_WARNING_CODES) for (const text of files) expect(text).toContain(`\`${code}\``);
  });
});

describe("Psi's own themes (D219)", () => {
  const dist = join(import.meta.dirname, "..", "dist");
  it.runIf(existsSync(join(dist, "light.css")))("keep the accent text they had", () => {
    expect(readFileSync(join(dist, "light.css"), "utf8")).toContain("--psi-fg-accent: oklch(from var(--psi-palette-sapphire) 0.48 min(c, 0.23) h);");
  });
});
