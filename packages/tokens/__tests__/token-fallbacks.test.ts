// D202: a component keeps the colour it had when no loaded theme sets the one a
// later release gave it.
import { describe, expect, it } from "vitest";
import { emitComponentVarsCSS } from "../scripts/emit-components.js";
import { componentVars } from "../src/components/registry.js";
import { checkContrast } from "../src/contrast-matrix.js";
import { resolve } from "../src/dsl/resolver.js";
import { TOKEN_FALLBACKS, withFallbacks } from "../src/emit/fallbacks.js";
import { tokenVar } from "../src/emit/css.js";
import { defaultPalette, defaultSlots } from "../src/palettes/default.js";
import { darkTheme } from "../src/themes/dark.js";
import { lightTheme } from "../src/themes/light.js";
import { assembleCustomerTheme, customerThemes } from "../src/themes/customers/index.js";

const css = Object.entries(componentVars).map(([name, vars]) => emitComponentVarsCSS(name, vars)).join("\n");

describe("token fallbacks (D202)", () => {
  it("stand behind every reader of those colours in components.css", () => {
    for (const [name, older] of Object.entries(TOKEN_FALLBACKS)) {
      expect(css).toContain(`var(${name}, var(${older}))`);
      expect(css).not.toContain(`var(${name})`);
    }
  });

  it("leave every other value alone", () => {
    expect(withFallbacks("var(--psi-fg-success)")).toBe("var(--psi-fg-success)");
    expect(withFallbacks("0 0 1px var(--psi-fg-danger-on-tint)")).toBe("0 0 1px var(--psi-fg-danger-on-tint, var(--psi-fg-danger))");
  });

  it("name colours every theme sets, and none that has a fallback itself", () => {
    const names = new Set(Object.keys(lightTheme).map(tokenVar));
    for (const [name, older] of Object.entries(TOKEN_FALLBACKS)) {
      expect(names).toContain(name);
      expect(names).toContain(older);
      expect(TOKEN_FALLBACKS).not.toHaveProperty([older]);
    }
  });

  it("are not in the token definitions, which the gates read", () => {
    expect(JSON.stringify(componentVars)).not.toMatch(/var\(--psi-[a-z0-9-]+, var\(/);
  });

  it.each([
    ["light", lightTheme, defaultPalette, defaultSlots],
    ["dark", darkTheme, defaultPalette, defaultSlots],
    ...Object.entries(customerThemes).map(([n, c]) => [n, assembleCustomerTheme(c), c.palette, c.slots] as const),
  ] as const)("read at 4.5:1 on a page of the %s theme", (_, theme, palette, slots) => {
    const resolved = resolve(theme, palette, slots);
    const pairs = [
      ...["Success", "Warning", "Danger", "Accent"].map((s) => ({ fg: `fg${s}`, bg: `fillTint${s}`, minRatio: 4.5 })),
      { fg: "fgSecondary", bg: "fillNeutral2", minRatio: 4.5 },
    ];
    expect(checkContrast(resolved, pairs).filter((r) => !r.pass)).toEqual([]);
  });
});
