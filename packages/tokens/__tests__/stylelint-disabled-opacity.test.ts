import { describe, expect, it } from "vitest";
import stylelint from "stylelint";
import { fileURLToPath } from "node:url";

const pluginPath = fileURLToPath(new URL("../../../tools/stylelint-plugin-psi-tokens.mjs", import.meta.url));
const config = { plugins: [pluginPath], rules: { "psi/disabled-opacity": true, "psi/component-tokens-only": true } };

async function lintCSS(code: string, codeFilename = "widget.module.css") {
  const { results } = await stylelint.lint({ code, codeFilename, config });
  return results[0].warnings.map((w) => w.text);
}

describe("psi/disabled-opacity (D215)", () => {
  it.each([
    ".x:disabled { opacity: 0.4; }",
    ".x.disabled:focus-visible { opacity: 0.7; }",
    ".box:has(.native:disabled) { opacity: 40%; }",
    ".action:disabled, .actionOff { opacity: .5; }",
    ".disabled { .icon { opacity: 0.4; } }",
    '.x[aria-disabled="true"] { opacity: calc(0.2 * 2); }',
  ])("errors on %s", async (code) => {
    const warnings = await lintCSS(code);
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toMatch(/--psi-disabled-opacity/);
  });

  it.each([
    ".x:disabled { opacity: var(--psi-disabled-opacity); }",
    ".x.disabled:focus-visible { opacity: max(0.7, var(--psi-disabled-opacity)); }",
    "@media (forced-colors: active) { .x:disabled { opacity: 1; } }",
    ".x:hover:not(:disabled) { opacity: 0.7; }",
    ".loader { opacity: 0.45; }",
  ])("passes %s", async (code) => {
    expect(await lintCSS(code)).toEqual([]);
  });

  it("only gates component CSS Modules", async () => {
    expect(await lintCSS(".x:disabled { opacity: 0.4; }", "app.css")).toEqual([]);
  });
});
