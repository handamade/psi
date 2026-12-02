import { describe, expect, it } from "vitest";
import stylelint from "stylelint";
import { fileURLToPath } from "node:url";

const pluginPath = fileURLToPath(new URL("../../../tools/stylelint-plugin-psi-tokens.mjs", import.meta.url));

const config = {
  plugins: [pluginPath],
  rules: { "psi/border-width": true, "psi/component-tokens-only": true },
};

async function lintCSS(decl: string, codeFilename = "widget.module.css") {
  const { results } = await stylelint.lint({ code: `.x { ${decl} }`, codeFilename, config });
  return results[0].warnings.map((w) => w.text);
}

describe("psi/border-width (D157)", () => {
  it.each([
    "border: 1px solid var(--psi-widget-border);",
    "border-bottom: 1px solid var(--psi-widget-border);",
    "border-inline-start: 0.5px solid var(--psi-widget-border);",
    "border-block: solid 2px var(--psi-widget-border);",
    "border-width: 0 2px 2px 0;",
    "border-top-width: thin;",
    "border: medium solid var(--psi-widget-border);",
  ])("errors on %s", async (decl) => {
    const warnings = await lintCSS(decl);
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toMatch(/--psi-border-width/);
  });

  it.each([
    "border: var(--psi-border-width) solid var(--psi-widget-border);",
    "border-inline-end: var(--psi-widget-24-border-width) solid transparent;",
    "border: 0;",
    "border: none;",
    "border-width: 0 var(--psi-border-width);",
    "border-radius: 1px;",
    "border-spacing: 2px;",
    "border-color: transparent;",
  ])("passes %s", async (decl) => {
    expect(await lintCSS(decl)).toEqual([]);
  });

  it("only gates component CSS Modules", async () => {
    expect(await lintCSS("border: 1px solid red;", "app.css")).toEqual([]);
  });

  it("component CSS may bind the width, and still no --psi-border-* colour", async () => {
    const warnings = await lintCSS("border: var(--psi-border-width) solid var(--psi-border-faint);");
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toMatch(/--psi-border-faint is not/);
  });
});
