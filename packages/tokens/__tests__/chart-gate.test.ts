import { describe, expect, it } from "vitest";
import { gateTheme, ThemeGateError } from "../src/theme/gate.js";
import { defaultPalette, defaultSlots } from "../src/palettes/default.js";
import { lightTheme } from "../src/themes/light.js";
import { darkTheme } from "../src/themes/dark.js";
import { customerThemes, assembleCustomerTheme } from "../src/themes/customers/index.js";
import { nonTextPairs } from "../src/contrast-matrix.js";
import { ref, set, token } from "../src/dsl/builders.js";

const gate = (theme: typeof lightTheme) => () => gateTheme("trial", theme, defaultPalette, defaultSlots);

describe("the chart gate (D162)", () => {
  it("passes every shipped theme", () => {
    expect(gate(lightTheme)).not.toThrow();
    expect(gate(darkTheme)).not.toThrow();
    for (const [name, c] of Object.entries(customerThemes)) {
      expect(() => gateTheme(name, assembleCustomerTheme(c), c.palette, c.slots, c.componentOverrides)).not.toThrow();
    }
  });

  it("holds every series to 3:1 on both chart surfaces", () => {
    for (let n = 1; n <= 6; n++) {
      for (const bg of ["bgPrimary", "bgSecondary"]) {
        expect(nonTextPairs).toContainEqual({ fg: `dataSeries${n}`, bg, minRatio: 3 });
      }
    }
  });

  it("fails two series that cannot be told apart, naming them", () => {
    const twins = { ...lightTheme, dataSeries2: lightTheme.dataSeries1! };
    expect(gate(twins)).toThrow(ThemeGateError);
    expect(gate(twins)).toThrow(/dataSeries1 and dataSeries2 .*ΔE 0\.0/);
  });

  it("warns instead of failing on the ΔE floor when asked to, for consumer themes", () => {
    const twins = { ...lightTheme, dataSeries2: lightTheme.dataSeries1! };
    const { warnings } = gateTheme("trial", twins, defaultPalette, defaultSlots, {}, { chartDeltaE: "warn" });
    expect(warnings.join("\n")).toMatch(/"trial".*dataSeries1 and dataSeries2 .*ΔE 0\.0 .*under normal/);
  });

  it("fails a series below 3:1 even when the ΔE floor only warns", () => {
    const faint = {
      ...lightTheme,
      dataSeries3: token({ from: ref.bgPrimary, l: set(0.9), c: set(0.02), h: set(155), scopes: ["surface", "border", "fill", "stroke"] }),
    };
    expect(() => gateTheme("trial", faint, defaultPalette, defaultSlots, {}, { chartDeltaE: "warn" })).toThrow(/dataSeries3 on bgPrimary/);
  });

  it("fails a series below 3:1", () => {
    const faint = {
      ...lightTheme,
      dataSeries3: token({ from: ref.bgPrimary, l: set(0.9), c: set(0.02), h: set(155), scopes: ["surface", "border", "fill", "stroke"] }),
    };
    expect(gate(faint)).toThrow(/dataSeries3 on bgPrimary/);
  });
});
