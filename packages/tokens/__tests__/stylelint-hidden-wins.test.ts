import { describe, expect, it } from "vitest";
import stylelint from "stylelint";
import { fileURLToPath } from "node:url";

const pluginPath = fileURLToPath(new URL("../../../tools/stylelint-plugin-psi-tokens.mjs", import.meta.url));

async function lintCSS(code: string, codeFilename = "widget.module.css") {
  const { results } = await stylelint.lint({ code, codeFilename, config: { plugins: [pluginPath], rules: { "psi/hidden-wins": true } } });
  return results[0].warnings.map((w) => w.text);
}

describe("psi/hidden-wins (D192)", () => {
  it.each([
    ".x[hidden] { display: none; }",
    ".x[hidden], .y { display: none; }",
    "@media print { .x > .y[hidden] { display: none; } }",
  ])("errors on %s", async (code) => {
    const warnings = await lintCSS(code);
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toMatch(/!important/);
  });

  it.each([
    ".x[hidden] { display: none !important; }",
    ".x { display: none; }",
    ".x:not([hidden]) { display: none; }",
    ".x[hidden] { opacity: 0; }",
  ])("accepts %s", async (code) => {
    expect(await lintCSS(code)).toEqual([]);
  });

  it("reads CSS Modules only", async () => {
    expect(await lintCSS(".x[hidden] { display: none; }", "page.css")).toEqual([]);
  });
});
