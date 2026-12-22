import { describe, expect, it } from "vitest";
import { checkContrast, nonTextPairs } from "../src/contrast-matrix.js";
import { resolve } from "../src/dsl/resolver.js";
import { defaultPalette, defaultSlots } from "../src/palettes/default.js";
import { lightTheme } from "../src/themes/light.js";
import { darkTheme } from "../src/themes/dark.js";
import { customerThemes, assembleCustomerTheme } from "../src/themes/customers/index.js";

const themes = [
  ["light", lightTheme, defaultPalette, defaultSlots],
  ["dark", darkTheme, defaultPalette, defaultSlots],
  ...Object.entries(customerThemes).map(([n, c]) => [n, assembleCustomerTheme(c), c.palette, c.slots] as const),
] as const;

/** The backgrounds of InlineAlert and Banner, where the ring of an action inside one is drawn (D175). */
const alertFills = ["fillNeutral3", "fillTintSuccess", "fillTintWarning", "fillTintDanger"];

describe("borderFocus (D146, D175)", () => {
  it("is gated at 3:1 on the backgrounds of InlineAlert and Banner", () => {
    expect(nonTextPairs).toEqual(
      expect.arrayContaining(alertFills.map((bg) => ({ fg: "borderFocus", bg, minRatio: 3 }))),
    );
  });

  it("is gated at 3:1 on bgPrimary and bgSecondary", () => {
    expect(nonTextPairs).toEqual(expect.arrayContaining([
      { fg: "borderFocus", bg: "bgPrimary", minRatio: 3 },
      { fg: "borderFocus", bg: "bgSecondary", minRatio: 3 },
    ]));
  });

  for (const [name, theme, palette, slots] of themes) {
    it(`passes in ${name}`, () => {
      const resolved = resolve(theme, palette, slots);
      const results = checkContrast(resolved, nonTextPairs.filter((p) => p.fg === "borderFocus"));
      expect(results).toHaveLength(6);
      expect(results.filter((r) => !r.pass)).toEqual([]);
    });
  }
});
