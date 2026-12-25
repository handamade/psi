// D215: psi-theme check can only name an old value that somebody wrote down.
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { emitThemeCSS } from "../src/emit/css.js";
import { defaultPalette, defaultSlots } from "../src/palettes/default.js";
import { formerDefaults } from "../src/theme/former-defaults.js";
import { darkTheme } from "../src/themes/dark.js";
import { lightTheme } from "../src/themes/light.js";

type Values = Record<string, string>;
const recorded = JSON.parse(readFileSync(new URL("./fixtures/theme-formulas.json", import.meta.url), "utf8")) as { light: Values; dark: Values };

const formulas = (css: string): Values => Object.fromEntries(
  [...css.matchAll(/^\s+(--_?psi-[\w-]+): (.*);$/gm)]
    .filter(([, name]) => !name.startsWith("--psi-palette-") && name !== "--_psi-defaults")
    .map(([, name, value]) => [name, value.replace(/--psi-palette-[\w-]+/g, "--psi-palette-*")]),
);
const current = {
  light: formulas(emitThemeCSS("light", lightTheme, defaultPalette, defaultSlots, "light")),
  dark: formulas(emitThemeCSS("dark", darkTheme, defaultPalette, defaultSlots, "dark")),
};

describe("the values Psi used to write (D215)", () => {
  it.each(["light", "dark"] as const)("a changed formula of %s is in the list with its old value", (scheme) => {
    const changed = Object.entries(recorded[scheme]).filter(([name, value]) => current[scheme][name] !== undefined && current[scheme][name] !== value);
    const unlisted = changed.filter(([name, value]) => !formerDefaults.some((f) => f[scheme][name] === value));
    expect(unlisted, "add an entry with these old values to the end of src/theme/former-defaults.ts, under the release that will carry the change").toEqual([]);
  });

  it.each(["light", "dark"] as const)("the record of %s is what Psi writes today", (scheme) => {
    expect(recorded[scheme], "once the test above passes, write the new values into fixtures/theme-formulas.json").toEqual(current[scheme]);
  });

  it("names only tokens that exist, in the order of the releases", () => {
    for (const { light, dark } of formerDefaults) {
      for (const name of Object.keys(light)) expect(current.light).toHaveProperty([name]);
      for (const name of Object.keys(dark)) expect(current.dark).toHaveProperty([name]);
    }
    const order = formerDefaults.map((f) => f.release.split(".").map(Number));
    expect(order).toEqual([...order].sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]));
  });

  it("lists nothing that is still written", () => {
    for (const { light, dark } of formerDefaults) {
      for (const [name, value] of Object.entries(light)) expect(current.light[name], name).not.toBe(value);
      for (const [name, value] of Object.entries(dark)) expect(current.dark[name], name).not.toBe(value);
    }
  });
});
