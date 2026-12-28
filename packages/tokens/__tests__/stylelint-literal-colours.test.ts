import { describe, expect, it } from "vitest";
import stylelint from "stylelint";
import { fileURLToPath } from "node:url";

// D161: component CSS binds tokens; a literal colour is one no theme can change.
const pluginPath = fileURLToPath(new URL("../../../tools/stylelint-plugin-psi-tokens.mjs", import.meta.url));
const config = { plugins: [pluginPath], rules: { "psi/component-tokens-only": true } };

async function lintCSS(code: string, codeFilename = "widget.module.css") {
  const { results } = await stylelint.lint({ code, codeFilename, config });
  return results[0].warnings.map((w) => w.text);
}

describe("psi/component-tokens-only: literal colours (D161)", () => {
  for (const literal of [
    "#000", "#00000029", "rgb(0 0 0)", "rgba(0, 0, 0, 0.16)", "hsl(0 0% 0%)", "hsla(0, 0%, 0%, 1)",
    "oklch(0.2 0 0)", "oklab(0.2 0 0)", "lab(20 0 0)", "lch(20 0 0)", "color(srgb 0 0 0)", "black", "white", "rebeccapurple",
  ]) {
    it(`reports ${literal}`, async () => {
      const warnings = await lintCSS(`.x { box-shadow: 0 1px 2px ${literal}; }`);
      expect(warnings).toHaveLength(1);
      expect(warnings[0]).toMatch(/literal colour/);
    });
  }

  for (const allowed of ["transparent", "currentColor", "inherit", "initial", "unset", "revert", "CanvasText", "Highlight", "HighlightText"]) {
    it(`allows ${allowed}`, async () => {
      expect(await lintCSS(`.x { color: ${allowed}; }`)).toEqual([]);
    });
  }

  it("does not read colour words inside token names, urls or comments", async () => {
    expect(await lintCSS(".x { color: var(--psi-widget-static-white); }")).toEqual([]);
    expect(await lintCSS(".x { background-image: url(red.svg); }")).toEqual([]);
    expect(await lintCSS(".x { color: var(--psi-widget-fg) /* black */; }")).toEqual([]);
  });

  for (const fallback of ["#000", "red", "rgb(0 0 0)"]) {
    it(`reports a var() fallback ${fallback}`, async () => {
      const warnings = await lintCSS(`.x { color: var(--psi-widget-x, ${fallback}); }`);
      expect(warnings).toHaveLength(1);
      expect(warnings[0]).toMatch(/literal colour/);
    });
  }

  it("allows a var() fallback that is another token", async () => {
    expect(await lintCSS(".x { color: var(--psi-widget-a, var(--psi-widget-b)); }")).toEqual([]);
  });

  it("reads tan() as the function and not as the colour (D229)", async () => {
    expect(await lintCSS(".x { scale: calc(1 + tan(atan2(4px, 16px))); }")).toEqual([]);
    expect(await lintCSS(".x { color: tan; }")).toHaveLength(1);
    expect(await lintCSS(".x { color: light-dark(red, var(--psi-widget-fg)); }")).toHaveLength(1);
  });

  it("does not mistake other words for colours", async () => {
    expect(await lintCSS(".x { animation-name: fade; font-weight: 700; display: block; }")).toEqual([]);
  });

  it("leaves files that are not component CSS alone", async () => {
    expect(await lintCSS(".x { color: #000; }", "site.css")).toEqual([]);
  });
});
