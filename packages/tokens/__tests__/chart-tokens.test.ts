import { describe, expect, it } from "vitest";
import { chartVars } from "../src/components/chart.js";
import { componentVars } from "../src/components/registry.js";
import { classifyComponentTokens } from "../src/emit/component-scope.js";
import { emitComponentVarsCSS } from "../scripts/emit-components.js";
import { emitDTCG } from "../scripts/emit-dtcg.js";
import { resolve } from "../src/dsl/resolver.js";
import { defaultPalette, defaultSlots } from "../src/palettes/default.js";
import { lightTheme } from "../src/themes/light.js";
import { guidance } from "../src/guidance.js";
import { wcagContrast } from "culori";
import { darkTheme } from "../src/themes/dark.js";
import { assembleCustomerTheme, customerThemes } from "../src/themes/customers/index.js";
import { compositeHex } from "../src/contrast-matrix.js";

const themes = [
  ["light", resolve(lightTheme, defaultPalette, defaultSlots)],
  ["dark", resolve(darkTheme, defaultPalette, defaultSlots)],
  ...Object.entries(customerThemes).map(
    ([name, c]) => [name, resolve(assembleCustomerTheme(c), c.palette, c.slots)] as const,
  ),
] as const;
type Resolved = (typeof themes)[number][1];
const CANVASES = ["bgPrimary", "bgSecondary"] as const;
const over = (r: Resolved, token: string, base: string) => {
  const t = r[token as keyof Resolved] as { hex: string; oklch: { alpha?: number } };
  return compositeHex(t.hex, t.oklch.alpha ?? 1, base);
};

describe("chart tokens (D162)", () => {
  it("aliases six series and the role tokens", () => {
    expect(chartVars).toEqual({
      "series-1": "var(--psi-data-series1)",
      "series-2": "var(--psi-data-series2)",
      "series-3": "var(--psi-data-series3)",
      "series-4": "var(--psi-data-series4)",
      "series-5": "var(--psi-data-series5)",
      "series-6": "var(--psi-data-series6)",
      muted: "var(--psi-border-control)",
      "focus-ring": "var(--psi-border-focus)",
      axis: "var(--psi-fg-secondary)",
      grid: "var(--psi-border-faint)",
      baseline: "var(--psi-border-neutral)",
      surface: "var(--psi-bg-primary)",
      up: "var(--psi-data-up)",
      down: "var(--psi-data-down)",
      warning: "var(--psi-fg-warning)",
      "title-font": "var(--psi-text-heading-14-20-medium)", // D195
    });
    expect(componentVars.chart).toBe(chartVars);
  });

  it("is declared again on every themed element, all but the title's font (D195)", () => {
    const scopes = classifyComponentTokens(componentVars, Object.keys(lightTheme));
    for (const key of Object.keys(chartVars)) {
      expect(scopes.get(`--psi-chart-${key}`), key).toBe(key === "title-font" ? "page" : "theme");
    }
    expect(emitComponentVarsCSS("chart", chartVars, scopes)).toContain(":where(:root, [data-psi-theme]) {");
  });

  it("files the series under color.data in DTCG", () => {
    const d = JSON.parse(emitDTCG("light", resolve(lightTheme, defaultPalette, defaultSlots)));
    expect(Object.keys(d.color.data).sort()).toEqual(["buy", "down", "sell", "series1", "series2", "series3", "series4", "series5", "series6", "up"]);
  });

  it("documents how to use the series", () => {
    expect(guidance.charts.order).toMatch(/1 to 6/);
    expect(guidance.charts.meaning).toMatch(/--psi-chart-up/);
    expect(guidance.charts.moreThanSix).toMatch(/Other/);
  });
});

describe("chart muted (D166)", () => {
  it.each(themes)("clears 3:1 on both canvases in %s", (_name, r) => {
    for (const canvas of CANVASES) {
      const bg = over(r, canvas, "#ffffff");
      // --psi-chart-muted aliases borderControl (D166): measured 3.23–3.41:1.
      expect(wcagContrast(over(r, "borderControl", bg), bg)).toBeGreaterThanOrEqual(3);
    }
  });
});
