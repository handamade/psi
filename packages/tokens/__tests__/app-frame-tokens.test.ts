import { describe, expect, it } from "vitest";
import { componentVars } from "../src/components/registry.js";
import { classifyComponentTokens } from "../src/emit/component-scope.js";
import { checkComponentText } from "../src/component-text.js";
import { checkOverrideScopes } from "../src/scope-gate.js";
import { gateTheme, ThemeGateError } from "../src/theme/gate.js";
import { buildThemeCss, type ThemeWarning } from "../src/theme/index.js";
import { resolve } from "../src/dsl/resolver.js";
import { defaultPalette, defaultSlots } from "../src/palettes/default.js";
import { darkTheme } from "../src/themes/dark.js";
import { lightTheme } from "../src/themes/light.js";

const shell = componentVars["app-shell"];
const scopes = classifyComponentTokens(componentVars, Object.keys(lightTheme));

describe("the frame's tokens (D185)", () => {
  it("one raised surface for the frame, and the page's own canvas and a 12px corner for main", () => {
    expect(shell["frame-bg"]).toBe("var(--psi-bg-secondary)");
    expect(shell["frame-main-bg"]).toBe("var(--psi-bg-primary)");
    expect(shell["frame-main-radius"]).toBe("var(--psi-radius-12)");
  });

  it("the frame's colour resolves in the frame's theme, the corner in the page's", () => {
    expect(scopes.get("--psi-app-shell-frame-bg")).toBe("theme");
    expect(scopes.get("--psi-app-shell-frame-main-bg")).toBe("theme");
    expect(scopes.get("--psi-app-shell-frame-main-radius")).toBe("page");
  });

  it("leaves the hand-built frame's tokens painting nothing (D110)", () => {
    expect([shell.bg, shell["main-bg"], shell["main-radius"]]).toEqual(["var(--psi-transparent)", "var(--psi-transparent)", "var(--psi-radius-0)"]);
  });
});

describe("the contrast gate on the frame's surfaces (D185)", () => {
  const dark = resolve(darkTheme, defaultPalette, defaultSlots);
  const failing = (overrides: Record<string, string>) =>
    checkComponentText(dark, componentVars, overrides).failures.map((f) => `${f.fg} on ${f.bg} (need ${f.minRatio})`);

  it("passes with the defaults", () => {
    expect(failing({})).toEqual([]);
  });

  it("holds the sidebar's, the header's and the nav's text, and the ring, on an overridden frame colour", () => {
    const f = failing({ "app-shell-frame-bg": "oklch(0.75 0.02 250)" });
    for (const token of ["app-shell-sidebar-fg", "nav-tree-item-fg", "navbar-fg", "navbar-link-fg"]) {
      expect(f).toContain(`--psi-${token} on --psi-app-shell-frame-bg (need 4.5)`);
    }
    expect(f).toContain("--psi-border-focus on --psi-app-shell-frame-bg (need 3)");
  });

  it("asks nothing of a theme that recolours its bar and sets no frame", () => {
    expect(failing({ "navbar-bg": "oklch(0.95 0 0)", "navbar-fg": "oklch(0.2 0 0)", "navbar-link-fg": "oklch(0.3 0 0)", "navbar-link-fg-hover": "oklch(0.2 0 0)" })).toEqual([]);
  });

  it("holds the page's text and ring on an overridden main surface", () => {
    const f = failing({ "app-shell-frame-main-bg": "oklch(0.75 0.02 250)" });
    expect(f).toContain("--psi-fg-primary on --psi-app-shell-frame-main-bg (need 4.5)");
    expect(f).toContain("--psi-fg-secondary on --psi-app-shell-frame-main-bg (need 4.5)");
    expect(f).toContain("--psi-fg-accent on --psi-app-shell-frame-main-bg (need 4.5)");
    expect(f).toContain("--psi-border-focus on --psi-app-shell-frame-main-bg (need 3)");
  });
});

describe("status text on the frame's main surface (D239)", () => {
  const surface = "--psi-app-shell-frame-main-bg";
  const inks = ["--psi-fg-success", "--psi-fg-warning", "--psi-fg-danger"];
  const theme = { palette: defaultPalette, slots: defaultSlots };
  // Body text, the accent and the ring still read on it: success is 4.19 and warning 4.49.
  const middling = { "app-shell-frame-main-bg": "oklch(0.87 0.01 250)" };
  const onSurface = (details: readonly ThemeWarning[]) => details.filter((d) => d.code === "contrast" && d.bg === surface);

  it("is held at 4.5:1 once a theme sets that surface, and not before", () => {
    const dark = resolve(darkTheme, defaultPalette, defaultSlots);
    const of = (overrides: Record<string, string>) =>
      checkComponentText(dark, componentVars, overrides).failures.filter((f) => f.bg === surface).map((f) => `${f.fg} ${f.minRatio}`);
    expect(of({ "app-shell-frame-main-bg": "oklch(0.75 0.02 250)" })).toEqual(expect.arrayContaining(inks.map((ink) => `${ink} 4.5`)));
    expect(of({ "app-shell-frame-bg": "oklch(0.75 0.02 250)" })).toEqual([]);
  });

  it("warns for a theme built outside Psi, which built before, and says what cures it", () => {
    const { details } = buildThemeCss("framed", { ...theme, componentOverrides: middling });
    const found = onSurface(details);
    expect(found.map((d) => d.code === "contrast" && `${d.fg} ${d.ratio}`)).toEqual(["--psi-fg-success 4.19", "--psi-fg-warning 4.49"]);
    for (const warning of found) {
      if (warning.code !== "contrast") throw new Error("not a contrast warning");
      expect(inks).toContain(warning.fg);
      expect(warning.group).toBe("tints");
      expect(warning.ratio).toBeLessThan(4.5);
      const after = buildThemeCss("framed", { ...theme, overrides: warning.cure!.overrides, componentOverrides: { ...middling, ...warning.cure!.componentOverrides } });
      expect(onSurface(after.details).some((d) => d.code === "contrast" && d.fg === warning.fg)).toBe(false);
    }
  });

  it("refuses one of Psi's own", () => {
    expect(() => gateTheme("t", lightTheme, defaultPalette, defaultSlots, middling)).toThrow(ThemeGateError);
  });

  it("still refuses any theme whose body text fails there", () => {
    expect(() => buildThemeCss("framed", { ...theme, componentOverrides: { "app-shell-frame-main-bg": "oklch(0.75 0.02 250)" } })).toThrow(/fg-secondary on --psi-app-shell-frame-main-bg/);
  });
});

describe("the page banners' gap (D185)", () => {
  it("is 0px, with its unit, and page-scoped", () => {
    expect(shell["banner-gap"]).toBe("0px");
    expect(scopes.get("--psi-app-shell-banner-gap")).toBe("page");
  });
});

describe("a 56px bar (D185)", () => {
  it("is a named value a theme can alias, and the default stays 64px", () => {
    expect(componentVars.navbar["56-height"]).toBe("3.5rem");
    expect(componentVars.navbar.height).toBe("4rem");
    expect(checkOverrideScopes({ "navbar-height": "var(--psi-navbar-56-height)" }, componentVars, lightTheme)).toEqual([]);
  });
});

describe("a palette colour on a colour key (D185)", () => {
  const palette = { ...defaultPalette, brandNight: { l: 0.2, c: 0.03, h: 260 } };
  const message = (key: string, value: string): string => {
    try {
      gateTheme("t", darkTheme, palette, defaultSlots, { [key]: value });
    } catch (e) {
      if (e instanceof ThemeGateError) return e.message;
      throw e;
    }
    throw new Error("the gate passed");
  };

  it("is still refused, with the variable named in full", () => {
    const v = checkOverrideScopes({ "app-shell-frame-bg": "var(--psi-palette-brandNight)" }, componentVars, darkTheme);
    expect(v.map((x) => x.token)).toEqual(["--psi-palette-brandNight"]);
  });

  it.each([
    ["app-shell-frame-bg", "--psi-bg-primary"],
    ["navbar-fg", "--psi-fg-primary"],
    ["navbar-border", "--psi-border-neutral"],
  ])("the error on %s says to bind a semantic token such as %s", (key, instead) => {
    const m = message(key, "var(--psi-palette-brandNight)");
    expect(m).toContain("binds --psi-palette-brandNight, a palette colour");
    expect(m).toContain(`var(${instead})`);
    expect(m).toContain("overrides");
  });

  it("gives no palette advice for another unknown variable", () => {
    const m = message("app-shell-frame-bg", "var(--psi-no-such-thing)");
    expect(m).toContain("binds --psi-no-such-thing");
    expect(m).not.toContain("palette colour");
  });
});
