import { describe, expect, it } from "vitest";
import { resolve } from "../src/dsl/resolver.js";
import { ref, set } from "../src/dsl/builders.js";
import { defaultPalette, defaultSlots } from "../src/palettes/default.js";
import { lightTheme } from "../src/themes/light.js";
import { darkTheme } from "../src/themes/dark.js";
import { customerThemes, assembleCustomerTheme } from "../src/themes/customers/index.js";
import { CHART_SERIES_NAMES } from "../src/generate/chart-series.js";

const hexes = (r: ReturnType<typeof resolve>) => CHART_SERIES_NAMES.map((n) => r[n]!.hex);

describe("every theme carries its chart series (D162)", () => {
  it("light and dark carry the spec's series, scoped to fills, strokes and borders", () => {
    expect(hexes(resolve(lightTheme, defaultPalette, defaultSlots))).toEqual(
      ["#395078", "#75423e", "#639474", "#86673c", "#9282b2", "#2e777b"],
    );
    expect(hexes(resolve(darkTheme, defaultPalette, defaultSlots))).toEqual(
      ["#6280b1", "#af6e69", "#74ae88", "#805d27", "#ac98d1", "#006f73"],
    );
    for (const name of CHART_SERIES_NAMES) {
      expect(lightTheme[name]!.scopes).toEqual(["surface", "border", "fill", "stroke"]);
      expect(darkTheme[name]!.scopes).toEqual(["surface", "border", "fill", "stroke"]);
    }
  });

  it("solves each customer theme against its own surfaces, not its base's", () => {
    for (const [name, c] of Object.entries(customerThemes)) {
      const r = resolve(assembleCustomerTheme(c), c.palette, c.slots);
      expect(hexes(r), name).toHaveLength(6);
    }
    const acme = customerThemes.acme!;
    const acmeHexes = hexes(resolve(assembleCustomerTheme(acme), acme.palette, acme.slots));
    expect(acmeHexes).toEqual(["#3a527a", "#77433f", "#477859", "#a78659", "#776795", "#4e979a"]);
  });

  it("writes each series as an absolute OKLCH value over the canvas", () => {
    const t = lightTheme.dataSeries1!;
    expect(t.from).toEqual(ref.bgPrimary);
    expect(t.h).toEqual(set(260));
  });
});
