import { formatHex, interpolate, wcagContrast } from "culori";
import { describe, expect, it } from "vitest";
import { componentTextPairs } from "../src/component-text.js";
import { componentVars } from "../src/components/registry.js";
import { alertTextPairs, checkContrast, compositeHex, dangerButtonPairs, describeBackground, nonTextPairs, solidNeutralPairs, wcagAAPairs } from "../src/contrast-matrix.js";
import { ref, set, slot, token } from "../src/dsl/builders.js";
import { resolve, type ResolvedTheme } from "../src/dsl/resolver.js";
import { tokenVar } from "../src/emit/css.js";
import { deriveTheme } from "../src/generate/derive.js";
import { CHROMA_WORDS } from "../src/generate/types.js";
import { defaultPalette, defaultSlots } from "../src/palettes/default.js";
import { gateTheme } from "../src/theme/gate.js";
import { buildThemeCss } from "../src/theme/index.js";
import { assembleCustomerTheme, customerThemes, mergeCustomerTheme, type CustomerTheme } from "../src/themes/customers/index.js";
import { darkTheme } from "../src/themes/dark.js";
import { lightTheme } from "../src/themes/light.js";

/** D207: contrast that was known to fall short, and is held now. */
const SURFACES = ["bgPrimary", "bgSecondary", "fillNeutral3", "fillTintAccent over bgSecondary"];
const themes = [
  ["light", resolve(lightTheme, defaultPalette, defaultSlots)],
  ["dark", resolve(darkTheme, defaultPalette, defaultSlots)],
  ...Object.entries(customerThemes).map(([n, c]) => [n, resolve(assembleCustomerTheme(c), c.palette, c.slots)] as const),
] as const;
const psi = { palette: defaultPalette, slots: defaultSlots };

/** What a stack of tokens draws, topmost first. */
const drawn = (r: ResolvedTheme, ...stack: string[]) =>
  stack.reduceRight((below, name) => compositeHex(r[name]!.hex, r[name]!.oklch.alpha ?? 1, below), r.bgPrimary!.hex);

/** The label of a subtle button on its own tint, at rest (D215), hovered and
 * pressed. `ink` is the label the theme writes, when it is not the default. */
const SUBTLE = { "accent-subtle": ["fgAccentOnTint", "fillTintAccent"], "danger-subtle": ["fgDanger", "fillTintDanger"] } as const;
function subtleButton(r: ResolvedTheme, variant: keyof typeof SUBTLE, written?: string) {
  const [byDefault, tint] = SUBTLE[variant];
  const label = written ?? byDefault;
  const ink = (state: string) => {
    const mix = new RegExp(`^color-mix\\(in oklab, var\\(--psi-button-${variant}-fg\\) (\\d+)%, var\\(--psi-fg-primary\\)\\)$`)
      .exec(componentVars.button![`${variant}-fg-${state}`] ?? "");
    if (!mix) return r[label]!.hex;
    return formatHex(interpolate([r.fgPrimary!.hex, r[label]!.hex], "oklab")(Number(mix[1]) / 100))!;
  };
  const alpha = (state: string) => state === "rest" ? r[tint]!.oklch.alpha! : Number(/\/ ([\d.]+)\)$/.exec(componentVars.button![`${variant}-bg-${state}`]!)![1]);
  return ["rest", "hover", "active"].flatMap((state) =>
    SURFACES.map((surface) => {
      const ground = compositeHex(r[tint]!.hex, alpha(state), drawn(r, ...surface.split(" over ")));
      return { state, surface, ratio: wcagContrast(ink(state), ground) };
    }));
}

/** The semantic colour a theme writes for the danger label (D215), if any. */
const dangerLabel = (overrides: Record<string, string> = {}) =>
  overrides["button-danger-subtle-fg"] === undefined ? undefined
    : overrides["button-danger-subtle-fg"] === `var(${tokenVar("fgDangerOnTint")})` ? "fgDangerOnTint" : "another colour";

describe("a solid neutral tag (D207)", () => {
  it("has a background of its own, which its label and StatusTag's shape are held on", () => {
    expect(componentVars.tag!["neutral-bg"]).toBe("var(--psi-fill-tint-neutral-strong)");
    expect(componentVars["status-tag"]!["neutral-bg"]).toBe("var(--psi-fill-tint-neutral-strong)");
    expect(nonTextPairs).toContainEqual({ fg: "fgPrimary", bg: "fillTintNeutralStrong", minRatio: 3 });
    expect(solidNeutralPairs.filter((p) => p.fg === "fillTintNeutralStrong").map((p) => describeBackground(p))).toEqual(SURFACES);
    expect(solidNeutralPairs.filter((p) => p.fg === "fgPrimary").map((p) => describeBackground(p)))
      .toEqual(SURFACES.map((s) => `fillTintNeutralStrong over ${s}`));
  });

  it.each(themes)("%s: shows on the page, a Panel, a hovered row and a selected one, with a readable label", (_name, r) => {
    for (const x of checkContrast(r, solidNeutralPairs)) {
      expect(x.ratio, `${x.fg} on ${describeBackground(x)}`).toBeGreaterThanOrEqual(x.fg === "fgPrimary" ? 4.5 : 1.2);
    }
    // And more than the subtle one beside it.
    for (const surface of SURFACES) {
      const [bg, ...over] = surface.split(" over ");
      const [solid, subtle] = checkContrast(r, ["fillTintNeutralStrong", "fillTintNeutral"].map((fg) => ({ fg, bg: bg!, over, minRatio: 1 })));
      expect(solid!.ratio).toBeGreaterThan(subtle!.ratio);
    }
  });

  it.each(themes)("%s: shows and reads in a Card that is hovered, pressed or selected (D206)", (_name, r) => {
    const half = compositeHex(r.fillTintAccent!.hex, r.fillTintAccent!.oklch.alpha! / 2, r.bgPrimary!.hex);
    expect(componentVars.card!["selected-bg"]).toContain("var(--psi-fill-tint-accent) l c h / calc(alpha * 0.5)");
    expect([componentVars.card!["bg-hover"], componentVars.card!["bg-active"]]).toEqual(["var(--psi-fill-neutral3)", "var(--psi-fill-neutral4)"]);
    for (const [state, ground] of Object.entries({ hovered: drawn(r, "fillNeutral3"), pressed: drawn(r, "fillNeutral4"), selected: half })) {
      const tag = compositeHex(r.fillTintNeutralStrong!.hex, r.fillTintNeutralStrong!.oklch.alpha!, ground);
      expect(wcagContrast(tag, ground), `${state}: the tag`).toBeGreaterThanOrEqual(1.2);
      expect(wcagContrast(r.fgPrimary!.hex, tag), `${state}: its label`).toBeGreaterThanOrEqual(4.5);
    }
  });

  const faint = token({ from: ref.fgPrimary, alpha: 0.01, scopes: ["surface"] });

  it("stops one of Psi's own themes when it does not show, and warns a consumer's", () => {
    expect(() => gateTheme("weak", { ...lightTheme, fillTintNeutralStrong: faint }, defaultPalette, defaultSlots))
      .toThrow(/fillTintNeutralStrong on bgPrimary 1\.0\d \(need 1\.2\)/);
    const { warnings } = buildThemeCss("weak", { ...psi, overrides: { fillTintNeutralStrong: faint } });
    expect(warnings.filter((w) => w.includes("fillTintNeutralStrong on"))).toHaveLength(4);
  });

  it("is thinned under a consumer's pale ink, so a theme that built still does and its label is readable", () => {
    // An ink as pale as the older pairs allow, with controls that keep their 3:1.
    const c: CustomerTheme = { ...psi, overrides: {
      fgPrimary: token({ from: slot.ink, l: set(0.475), c: set(0.02) }),
      fgSecondary: token({ from: ref.fgPrimary, alpha: 1 }),
      borderControl: token({ from: ref.fgPrimary, alpha: 0.9 }),
      borderControlHover: token({ from: ref.fgPrimary, alpha: 1 }),
      fillControlHover: token({ from: ref.fgPrimary, alpha: 1 }),
    } };
    const merged = mergeCustomerTheme(c);
    expect(merged.fillTintNeutralStrong!.alpha).toBeLessThan(0.12);
    expect(() => buildThemeCss("pale", c)).not.toThrow();
    const label = checkContrast(resolve(merged, c.palette, c.slots), [{ fg: "fgPrimary", bg: "fillTintNeutralStrong", minRatio: 4.5 }]);
    expect(label[0]!.pass).toBe(true);
  });
});

describe("links and errors in an alert (D207)", () => {
  it("are held on the four backgrounds, on the page and on a Panel", () => {
    const seen = alertTextPairs.map((p) => `${p.fg} on ${describeBackground(p)}`);
    for (const fg of ["fgAccent", "fgDanger"]) {
      expect(seen).toContain(`${fg} on fillNeutral3`);
      for (const status of ["Success", "Warning", "Danger"]) {
        for (const over of ["bgPrimary", "bgSecondary"]) expect(seen).toContain(`${fg} on fillTint${status} over ${over}`);
      }
    }
    expect(alertTextPairs.every((p) => p.minRatio === 4.5)).toBe(true);
  });

  it.each(themes)("%s: read there", (_name, r) => {
    expect(checkContrast(r, alertTextPairs).filter((x) => !x.pass)).toEqual([]);
  });

  it("stop one of Psi's own themes, and only warn a consumer's", () => {
    // The palest link that everything older allows.
    const link = (l: number) => ({ ...lightTheme.fgAccent!, l: set(l) });
    const clears = (l: number) => checkContrast(resolve({ ...lightTheme, fgAccent: link(l) }, defaultPalette, defaultSlots), wcagAAPairs).every((r) => r.pass);
    let l = 0.45;
    while (clears(l + 0.005)) l += 0.005;
    expect(() => gateTheme("pale-link", { ...lightTheme, fgAccent: link(l) }, defaultPalette, defaultSlots)).toThrow(/fgAccent on fillTintDanger over bgPrimary 4\.\d+ \(need 4\.5\)/);
    const { warnings } = buildThemeCss("pale-link", { ...psi, overrides: { fgAccent: link(l) } });
    expect(warnings.some((w) => /^alerts in "pale-link": fgAccent on fillTintDanger over bgPrimary is 4\.\d+ \(need 4\.5\); to cure it, set overrides\.fgAccent to token\(.+\)$/.test(w))).toBe(true);
  });
});

describe.each(["accent-subtle", "danger-subtle"] as const)("a subtle button, %s (D207)", (variant) => {
  it("has the label and the tint that are measured here", () => {
    const [label, tint] = SUBTLE[variant];
    expect(componentVars.button![`${variant}-fg`]).toBe(`var(${tokenVar(label)})`);
    expect(componentVars.button![`${variant}-bg`]).toBe(`var(${tokenVar(tint)})`);
  });

  it.each(themes)("%s: its label reads at 4.5 at rest, hovered and pressed, wherever it stands", (_name, r) => {
    for (const x of subtleButton(r, variant)) expect(x.ratio, `${x.state} on ${x.surface}`).toBeGreaterThanOrEqual(4.5);
  });
});

describe("the label of a danger-subtle button at rest (D215)", () => {
  const LABEL = /--psi-button-danger-subtle-fg(?:-hover|-active)?: [^;]+;/g;
  // A danger text that clears what older gates ask and not a selected row.
  const own: CustomerTheme = { ...psi, overrides: { fgDanger: token({ from: slot.danger, l: set(0.5), c: set(0.19) }) } };

  it("is Psi's own ink in Psi's own themes, whose files gain nothing", () => {
    for (const [name, r] of themes) expect(checkContrast(r, dangerButtonPairs).filter((x) => !x.pass), name).toEqual([]);
    for (const [name, c] of Object.entries(customerThemes)) expect(buildThemeCss(name, c).css).not.toMatch(LABEL);
  });

  it("stops one of Psi's own themes that would not read", () => {
    const pale = { ...lightTheme, ...own.overrides, fgDanger: { ...own.overrides!.fgDanger!, scopes: lightTheme.fgDanger!.scopes } };
    expect(() => gateTheme("pale", pale, defaultPalette, defaultSlots)).toThrow(/fgDanger on fillTintDanger over fillTintAccent over bgSecondary 4\.\d+ \(need 4\.5\)/);
  });

  it("is the tag's ink in an app's theme that would not read, and stays stronger under the pointer", () => {
    const { css } = buildThemeCss("own", own);
    expect(css.match(LABEL)).toEqual(["--psi-button-danger-subtle-fg: var(--psi-fg-danger-on-tint);"]);
    const r = resolve(assembleCustomerTheme(own), own.palette, own.slots);
    expect(subtleButton(r, "danger-subtle").some((x) => x.ratio < 4.5)).toBe(true);
    for (const x of subtleButton(r, "danger-subtle", "fgDangerOnTint")) expect(x.ratio, `${x.state} on ${x.surface}`).toBeGreaterThanOrEqual(4.5);
  });

  it("is left alone where the theme sets the label or its background", () => {
    const label = buildThemeCss("own", { ...own, componentOverrides: { "button-danger-subtle-fg": "var(--psi-fg-primary)" } }).css;
    expect(label.match(LABEL)).toContain("--psi-button-danger-subtle-fg: var(--psi-fg-primary);");
    expect(label).not.toContain("--psi-button-danger-subtle-fg: var(--psi-fg-danger-on-tint)");
    const ground = buildThemeCss("own", { ...own, componentOverrides: { "button-danger-subtle-bg": "var(--psi-fill-tint-danger)" } }).css;
    expect(ground).not.toMatch(LABEL);
  });

  it("travels with a generated definition, and building that again writes it once", () => {
    const { light } = deriveTheme({ hue: 315, chroma: "electric", mode: "light", radius: 8, name: "b" });
    expect(light.customProperties["--psi-button-danger-subtle-fg"]).toBe("var(--psi-fg-danger-on-tint)");
    expect(buildThemeCss("b", light.customerTheme).css.match(LABEL)).toEqual(["--psi-button-danger-subtle-fg: var(--psi-fg-danger-on-tint);"]);
  });
});

describe("a pressed danger item in a menu (D207)", () => {
  it("is held on the pressed row", () => {
    expect(componentTextPairs(componentVars).filter((p) => p.token === "menu-item-fg-danger").map((p) => p.surface)).toContain("menu-item-bg-active");
  });

  it("only warns a consumer's theme, whatever the theme set", () => {
    const { warnings } = buildThemeCss("press", { ...psi, componentOverrides: { "menu-item-bg-active": "var(--psi-fill-danger)" } });
    expect(warnings.some((w) => w.includes("--psi-menu-item-fg-danger on --psi-menu-item-bg-active"))).toBe(true);
  });
});

describe("a theme that set its own colours before (D207)", () => {
  it.each(["tag-neutral-fg", "status-tag-neutral-fg"])("%s: one that read on the old neutral tag still builds, with a warning", (name) => {
    const { warnings } = buildThemeCss("grey", { ...psi, componentOverrides: { [name]: "#666666" } });
    expect(warnings.filter((w) => w.includes(`--psi-${name} on `))).toHaveLength(1);
  });

  it("one that never read is refused, and so is one on a background of its own", () => {
    expect(() => buildThemeCss("grey", { ...psi, componentOverrides: { "tag-neutral-fg": "#888888" } })).toThrow("--psi-tag-neutral-fg");
    expect(() => buildThemeCss("grey", { ...psi, componentOverrides: { "tag-neutral-fg": "#666666", "tag-neutral-bg": "#cccccc" } })).toThrow("--psi-tag-neutral-fg");
  });

  it.each(["accent-subtle", "danger-subtle"])("%s: a label of its own is the label in every state", (variant) => {
    const css = (componentOverrides: Record<string, string>) => buildThemeCss("mine", { ...psi, componentOverrides }).css;
    const fg = `button-${variant}-fg`;
    const own = css({ [fg]: "var(--psi-fg-primary)" });
    expect(own).toContain(`--psi-${fg}-hover: var(--psi-${fg});`);
    expect(own).toContain(`--psi-${fg}-active: var(--psi-${fg});`);
    const both = css({ [fg]: "var(--psi-fg-primary)", [`${fg}-hover`]: "var(--psi-fg-static-black)" });
    expect(both.match(new RegExp(`--psi-${fg}-hover:`, "g"))).toHaveLength(1);
    expect(both).toContain(`--psi-${fg}-hover: var(--psi-fg-static-black);`);
    expect(css({ "control-radius": "4px" })).not.toContain(`${fg}-hover`);
  });
});

describe("themes derived from a brand (D207)", () => {
  it.each(CHROMA_WORDS)("chroma %s: every pair passes, over 24 hues in both modes", async (chroma) => {
    const bad: string[] = [];
    for (let hue = 0; hue < 360; hue += 15) {
      await new Promise((done) => setImmediate(done));
      const pair = deriveTheme({ hue, chroma, mode: "light", radius: 8, name: "b" });
      for (const { mode, resolved, customerTheme } of [pair.light, pair.dark]) {
        for (const r of checkContrast(resolved, [...solidNeutralPairs, ...alertTextPairs])) {
          if (!r.pass) bad.push(`${hue} ${mode} ${r.fg} on ${describeBackground(r)} ${r.ratio}`);
        }
        for (const variant of ["accent-subtle", "danger-subtle"] as const) {
          for (const x of subtleButton(resolved, variant, variant === "danger-subtle" ? dangerLabel(customerTheme.componentOverrides) : undefined)) {
            if (x.ratio < 4.5) bad.push(`${hue} ${mode} ${variant} button ${x.state} on ${x.surface} ${x.ratio.toFixed(2)}`);
          }
        }
        const pressed = checkContrast(resolved, [{ fg: "fgDangerOnTint", bg: "fillNeutral4", minRatio: 4.5 }]);
        if (!pressed[0]!.pass) bad.push(`${hue} ${mode} pressed danger item ${pressed[0]!.ratio}`);
      }
    }
    expect(bad).toEqual([]);
  }, 60_000);
});
