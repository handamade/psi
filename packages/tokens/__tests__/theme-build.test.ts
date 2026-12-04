// D81 — a consumer builds a gated theme from its own definition, outside the
// Psi repo, through the same validate → contrast → scope gates as Psi's build.
import { afterAll, describe, expect, it } from "vitest";
import { mkdirSync, readFileSync, rmSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildThemeCss, ThemeGateError, type CustomerTheme } from "../src/theme/index.js";
import { run } from "../src/cli/psi-theme.js";
import { customerThemes, assembleCustomerTheme, customerColorScheme } from "../src/themes/customers/index.js";
import { emitThemeCSS } from "../src/emit/css.js";
import { set, slot, token } from "../src/dsl/builders.js";

const forest: CustomerTheme = {
  palette: {
    pine: { l: 0.2, c: 0.02, h: 150 },
    paper: { l: 0.99, c: 0.004, h: 150 },
    leaf: { l: 0.5, c: 0.12, h: 150 },
    moss: { l: 0.55, c: 0.1, h: 185 },
    amber: { l: 0.78, c: 0.15, h: 80 },
    brick: { l: 0.55, c: 0.2, h: 25 },
  },
  slots: { ink: "pine", canvas: "paper", accent: "leaf", success: "moss", warning: "amber", danger: "brick" },
};

describe("buildThemeCss (D81)", () => {
  it("emits exactly what Psi's own build emits for a shipped customer theme", () => {
    const acme = customerThemes.acme;
    const expected = emitThemeCSS("acme", assembleCustomerTheme(acme), acme.palette, acme.slots, customerColorScheme(acme), {
      fonts: acme.fonts,
      componentOverrides: acme.componentOverrides,
    });
    expect(buildThemeCss("acme", acme).css).toBe(expected);
  });

  it("scopes a consumer theme to its own data-psi-theme attribute, never :root", () => {
    const { css } = buildThemeCss("forest", forest);
    expect(css).toContain('[data-psi-theme="forest"] {');
    expect(css).not.toContain(":root");
  });

  it("refuses a theme that fails WCAG AA, naming every failing pair", () => {
    // A pale accent under white on-accent text fails the fill contrast.
    const pale: CustomerTheme = { ...forest, palette: { ...forest.palette, leaf: { l: 0.86, c: 0.12, h: 150 } } };
    let caught: unknown;
    try {
      buildThemeCss("pale", pale);
    } catch (e) {
      caught = e;
    }
    expect(caught).toBeInstanceOf(ThemeGateError);
    const err = caught as ThemeGateError;
    expect(err.theme).toBe("pale");
    expect(err.contrastFailures.length).toBeGreaterThan(0);
    expect(err.message).toMatch(/contrast/i);
  });

  it("builds a plain white canvas whose chart series land under ΔE 7, and warns (D162)", () => {
    // #ffffff page, #e5e7eb Panel: the best solve is ΔE 6.9 under tritanopia.
    // It built on 0.43, so it must still build; the warning names the pair.
    const white: CustomerTheme = {
      ...forest,
      palette: { ...forest.palette, paper: { l: 1, c: 0, h: 0 } },
      overrides: {
        bgSecondary: token({ from: slot.canvas, l: set(0.9276), c: set(0.0058), h: set(264.53), scopes: ["surface"] }),
      },
    };
    const { css, warnings } = buildThemeCss("white", white);
    expect(css).toContain("--psi-data-series1:");
    const chart = warnings.filter((w) => /chart/i.test(w));
    expect(chart).toHaveLength(1);
    expect(chart[0]).toMatch(/"white".*dataSeries\d and dataSeries\d .*ΔE 6\.\d .*under tritanopia/);
  });

  it("refuses a canvas where a chart series cannot reach 3:1, keeping the AA failures (D162)", () => {
    const grey: CustomerTheme = { ...forest, palette: { ...forest.palette, paper: { l: 0.6, c: 0, h: 0 } } };
    let caught: unknown;
    try {
      buildThemeCss("grey", grey);
    } catch (e) {
      caught = e;
    }
    expect(caught).toBeInstanceOf(ThemeGateError);
    const err = caught as ThemeGateError;
    expect(err.theme).toBe("grey");
    expect(err.chartFailures.length).toBeGreaterThan(0);
    expect(err.chartFailures.join(" ")).toMatch(/cannot reach|under the 3:1 floor/);
    expect(err.contrastFailures.length).toBeGreaterThan(0);
    expect(err.message).toMatch(/^grey theme failed its gates/);
  });

  it("builds a dark-based theme for a sub-tree, such as a dark sidebar", () => {
    const sidebar: CustomerTheme = {
      ...forest,
      base: "dark",
      palette: { ...forest.palette, pine: { l: 0.97, c: 0.01, h: 150 }, paper: { l: 0.18, c: 0.03, h: 150 }, leaf: { l: 0.5, c: 0.12, h: 150 } },
    };
    const { css } = buildThemeCss("forest-sidebar", sidebar);
    expect(css).toContain('[data-psi-theme="forest-sidebar"] {');
    // D116 — a dark base declares a dark scheme, so its pickers and scrollbars draw dark.
    expect(css).toContain("\n    color-scheme: dark;\n");
  });

  it("declares a light scheme for a theme that names no base (D116)", () => {
    expect(forest.base).toBeUndefined();
    const { css } = buildThemeCss("forest", forest);
    expect(css).toContain("\n    color-scheme: light;\n");
    expect(css).not.toContain("color-scheme: dark");
  });
});

describe("psi-theme CLI (D81)", () => {
  // Inside the package: Vitest resolves dynamic imports through Vite, which
  // refuses files outside the project (such as the OS temp dir).
  const dir = join(fileURLToPath(new URL(".", import.meta.url)), ".psi-theme-tmp");
  mkdirSync(dir, { recursive: true });
  afterAll(() => rmSync(dir, { recursive: true, force: true }));

  it("writes the gated CSS for a definition module and exits 0", async () => {
    const def = join(dir, "forest.mjs");
    writeFileSync(def, `export default ${JSON.stringify(forest)};\n`);
    const out = join(dir, "forest.css");
    const code = await run([def, "--name", "forest", "--out", out]);
    expect(code).toBe(0);
    expect(readFileSync(out, "utf8")).toBe(buildThemeCss("forest", forest).css);
  });

  it("exits 1 and writes nothing when the gate refuses the theme", async () => {
    const pale = { ...forest, palette: { ...forest.palette, leaf: { l: 0.86, c: 0.12, h: 150 } } };
    const def = join(dir, "pale.mjs");
    writeFileSync(def, `export default ${JSON.stringify(pale)};\n`);
    const out = join(dir, "pale.css");
    const code = await run([def, "--name", "pale", "--out", out]);
    expect(code).toBe(1);
    expect(existsSync(out)).toBe(false);
  });

  it("exits 2 on missing arguments", async () => {
    expect(await run([])).toBe(2);
  });
});
