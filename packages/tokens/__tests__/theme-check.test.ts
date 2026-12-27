// D202: an app asks whether a finished theme file has every colour the
// installed version needs.
import { afterAll, describe, expect, it, vi } from "vitest";
import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildThemeCss, checkThemeCss, type CustomerTheme } from "../src/theme/index.js";
import { run } from "../src/cli/psi-theme.js";
import { emitThemeCSS } from "../src/emit/css.js";
import { defaultPalette, defaultSlots } from "../src/palettes/default.js";
import { formerDefaults } from "../src/theme/former-defaults.js";
import { deriveTheme } from "../src/generate/derive.js";
import { set, slot, token } from "../src/dsl/builders.js";
import { lightTheme } from "../src/themes/light.js";
import { darkTheme } from "../src/themes/dark.js";
import { customerThemes } from "../src/themes/customers/index.js";

const acme = buildThemeCss("acme", customerThemes.acme).css;
const ember = buildThemeCss("ember", customerThemes.ember).css;
const light = emitThemeCSS("light", lightTheme, defaultPalette, defaultSlots, "light");
const dark = emitThemeCSS("dark", darkTheme, defaultPalette, defaultSlots, "dark");

/** The file as an older Psi wrote it: without the colours that match. */
const without = (css: string, names: RegExp) =>
  css.split("\n").filter((line) => !names.test(line.trim().split(":")[0])).join("\n");
const ON_TINT = /^--psi-fg-(success|warning|danger)-on-tint$/;
const minified = (css: string) => css.replace(/\s*\n\s*/g, "").replace(/;}/g, "}").replace(/ \{/g, "{").replace(/"/g, "");

describe("checkThemeCss (D202)", () => {
  it.each([["light", light], ["dark", dark], ["acme", acme], ["ember", ember]])("finds nothing missing in %s", (theme, css) => {
    expect(checkThemeCss(css)).toEqual([{ theme, missing: [], outdated: [] }]);
  });

  it("names exactly the colours an older build lacks", () => {
    expect(checkThemeCss(without(ember, ON_TINT))).toEqual([
      { theme: "ember", missing: ["--psi-fg-success-on-tint", "--psi-fg-warning-on-tint", "--psi-fg-danger-on-tint"], outdated: [] },
    ]);
  });

  it("needs the market presets, which a nested preset would take from another theme", () => {
    const [{ missing }] = checkThemeCss(without(dark, /^--_psi-/));
    expect(missing).toContain("--_psi-green-up-data-up");
    expect(missing).toContain("--_psi-blue-up-fill-tint-down");
    expect(missing.every((name) => name.startsWith("--_psi-"))).toBe(true);
  });

  it("covers every colour a theme can have, so a new one needs no list", () => {
    const [{ missing }] = checkThemeCss('[data-psi-theme="x"] { --psi-bg-primary: red; --psi-fg-primary: red }');
    const written = [...new Set([...light.matchAll(/^\s+(--_?psi-[\w-]+):/gm)].map((m) => m[1]))];
    const colours = written.filter((name) => !name.startsWith("--psi-palette-") && name !== "--_psi-defaults");
    expect([...missing, "--psi-bg-primary", "--psi-fg-primary"].sort()).toEqual(colours.sort());
  });

  it("does not ask for fonts, component overrides or Psi's own palette names", () => {
    const bare: CustomerTheme = { palette: customerThemes.acme.palette, slots: customerThemes.acme.slots };
    const css = buildThemeCss("bare", bare).css;
    expect(css).not.toMatch(/--psi-font-|--psi-palette-sapphire|psi\.components/);
    expect(checkThemeCss(css)).toEqual([{ theme: "bare", missing: [], outdated: [] }]);
  });

  it("reads a minified file", () => {
    expect(checkThemeCss(minified(ember))).toEqual([{ theme: "ember", missing: [], outdated: [] }]);
    expect(checkThemeCss(minified(without(ember, ON_TINT)))[0].missing).toHaveLength(3);
  });

  it("checks each theme of a file by itself", () => {
    const both = checkThemeCss(`${acme}\n${without(dark, ON_TINT)}`);
    expect(both.map(({ theme, missing }) => [theme, missing.length])).toEqual([["acme", 0], ["dark", 3]]);
  });

  it("reads several rules for one theme together, in any layer or selector list", () => {
    const [first, second] = [without(acme, ON_TINT), without(acme, /^(?!--psi-fg-(success|warning|danger)-on-tint$)--/)];
    expect(checkThemeCss(first + second)[0].missing).toEqual([]);
    const listed = second.replace('[data-psi-theme="acme"]', ".x, html[data-psi-theme='acme']");
    expect(checkThemeCss(`${first}@layer app { ${listed} }`)[0].missing).toEqual([]);
  });

  it("does not count a colour set only under a condition, and still reads a theme that is all under one", () => {
    const [old, added] = [without(acme, ON_TINT), without(acme, /^(?!--psi-fg-(success|warning|danger)-on-tint$)--/)];
    for (const condition of ["@media print", "@supports not (color: red)", "@container (width > 1px)"]) {
      expect(checkThemeCss(`${old} ${condition} { ${added} }`)).toEqual([{ theme: "acme", missing: expect.objectContaining({ length: 3 }), outdated: [] }]);
    }
    expect(checkThemeCss(`@media (prefers-color-scheme: dark) { ${dark} }`)).toEqual([{ theme: "dark", missing: [], outdated: [] }]);
    // A minifier's block for browsers that know a colour space sets a few again.
    expect(checkThemeCss(`${acme} @supports (color: lab(0% 0 0)) { [data-psi-theme="acme"] { --psi-bg-primary: red; --psi-fg-primary: red } }`))
      .toEqual([{ theme: "acme", missing: [], outdated: [] }]);
  });

  it("sees a theme after a selector with escaped quotes and braces", () => {
    const utilities = ".before\\:content-\\[\\'\\'\\]::before { --tw-content: ''; } .a\\{b { color: red } .c\\\"d { color: red }";
    const old = without(ember, ON_TINT);
    expect(checkThemeCss(`${acme} ${utilities} ${old} .x { font-family: 'Inter' }`).map((r) => [r.theme, r.missing.length]))
      .toEqual([["acme", 0], ["ember", 3]]);
  });

  it("refuses a file that ends inside a block, which could hide a theme", () => {
    expect(() => checkThemeCss(`${acme} .x { color: red ${without(ember, ON_TINT)}`)).toThrow(/ends inside/);
  });

  it("does not count a colour that stands in a comment, a string or another selector", () => {
    const old = without(acme, /^--psi-fg-success-on-tint$/);
    const decl = "--psi-fg-success-on-tint: red;";
    for (const css of [
      `/* [data-psi-theme="acme"] { ${decl} } */ ${old}`,
      `${old} a::before { content: '} [data-psi-theme="acme"] { ${decl} }'; }`,
      `${old} [data-psi-theme="acme"] .card { ${decl} }`,
      `${old} .desk { [data-psi-theme="acme"] { ${decl} } }`,
      `${old} [data-psi-theme="acme"]:where([data-psi-density="compact"]) { ${decl} }`,
    ]) {
      expect(checkThemeCss(css)).toEqual([{ theme: "acme", missing: ["--psi-fg-success-on-tint"], outdated: [] }]);
    }
  });

  it("does not take a rule that adjusts another theme for a theme", () => {
    const css = `${acme} [data-psi-theme="dark"] { --psi-fg-secondary: grey; } :root { --psi-font-sans: Inter; }`;
    expect(checkThemeCss(css).map((t) => t.theme)).toEqual(["acme"]);
    expect(checkThemeCss(".x { color: red }")).toEqual([]);
    expect(checkThemeCss("")).toEqual([]);
  });

  it("reads a theme that an app puts on :root", () => {
    const rooted = acme.replaceAll('[data-psi-theme="acme"]', ":root");
    expect(checkThemeCss(rooted)).toEqual([{ theme: ":root", missing: [], outdated: [] }]);
  });
});

/** The file as 0.46.0 wrote it: with that release's formulas, and no mark. */
const aged = (css: string, scheme: "light" | "dark") => {
  const old = css.split("\n").filter((line) => !line.includes("--_psi-defaults")).map((line) => {
    const [, name, value] = /^\s+(--psi-[\w-]+): (.*);$/.exec(line) ?? [];
    const former = name && formerDefaults[0][scheme][name];
    if (!former || value !== currentOf(scheme, name).replace("*", paletteIn(value))) return line;
    return `    ${name}: ${former.replace("--psi-palette-*", `--psi-palette-${paletteIn(value)}`)};`;
  });
  return old.join("\n");
};
const paletteIn = (value: string) => /--psi-palette-([\w-]+)/.exec(value)?.[1] ?? "";
const currentOf = (scheme: "light" | "dark", name: string) =>
  new RegExp(`^\\s+${name}: (.*);$`, "m").exec(scheme === "light" ? light : dark)![1].replace(/--psi-palette-[\w-]+/, "--psi-palette-*");
const DARK_NAMES = Object.keys(formerDefaults[0].dark);

/** An app's own dark theme, with its own palette name and nothing overridden. */
const night: CustomerTheme = {
  base: "dark",
  palette: { ...defaultPalette, brandNight: { l: 0.25, c: 0.02, h: 300 } },
  slots: { ...defaultSlots, ink: "brandNight" },
};

describe("checkThemeCss: values Psi has changed since (D215)", () => {
  const built = buildThemeCss("night", night).css;

  it("names each value an older build wrote, the release that changed it, and what Psi writes now", () => {
    const [{ missing, outdated }] = checkThemeCss(aged(built, "dark"));
    expect(missing).toEqual([]);
    expect(outdated.map((o) => o.name)).toEqual(DARK_NAMES);
    expect(outdated[0]).toEqual({
      name: "--psi-bg-primary",
      value: "oklch(from var(--psi-palette-brandNight) 0.15 0.01 h)",
      changedIn: "0.47.0",
      now: "oklch(from var(--psi-palette-brandNight) 0.15 calc(c * 0.5) h)",
    });
  });

  it("does so in a light theme, where a dark one's current value is the old one", () => {
    const old = aged(buildThemeCss("acme", { ...customerThemes.acme, overrides: undefined }).css, "light");
    expect(checkThemeCss(old)[0].outdated.map((o) => o.name)).toEqual(["--psi-fg-secondary"]);
    expect(checkThemeCss(dark)[0].outdated).toEqual([]);
  });

  it("reads a minified file, with .15 for 0.15 and no spaces", () => {
    const small = minified(aged(built, "dark")).replace(/\b0\./g, ".").replace(/ ?([/*]) ?/g, "$1");
    expect(checkThemeCss(small)[0].outdated.map((o) => o.name)).toEqual(DARK_NAMES);
    expect(checkThemeCss(minified(built).replace(/\b0\./g, ".").replace(/ ?([/*]) ?/g, "$1"))[0].outdated).toEqual([]);
  });

  it("never mentions a value Psi did not write", () => {
    const own = aged(built, "dark").replace(/(--psi-bg-primary:) [^;]+/, "$1 oklch(from var(--psi-palette-brandNight) 0.16 0.01 h)")
      .replace(/(--psi-bg-secondary:) [^;]+/, "$1 #101418");
    const names = checkThemeCss(own)[0].outdated.map((o) => o.name);
    expect(names).toEqual(DARK_NAMES.slice(2));
  });

  it("does not list an old value that the definition keeps, once the theme is built again", () => {
    const kept = buildThemeCss("night", {
      ...night,
      overrides: { bgPrimary: token({ from: slot.ink, l: set(0.15), c: set(0.01) }) },
    }).css;
    expect(kept).toContain("--psi-bg-primary: oklch(from var(--psi-palette-brandNight) 0.15 0.01 h);");
    expect(checkThemeCss(kept)[0].outdated).toEqual([]);
    // Without the mark the same line cannot be told from an old one.
    expect(checkThemeCss(kept.replace(/.*--_psi-defaults.*\n/, ""))[0].outdated.map((o) => o.name)).toEqual(["--psi-bg-primary"]);
  });

  it("goes by the value that wins: an app's rule outside a layer, then the last one", () => {
    const old = aged(built, "dark");
    const rule = (value: string) => `[data-psi-theme="night"] { --psi-bg-primary: ${value}; }`;
    const listed = (css: string) => checkThemeCss(css)[0].outdated.some((o) => o.name === "--psi-bg-primary");
    expect(listed(old)).toBe(true);
    expect(listed(`${rule("#111")} ${old}`)).toBe(false);
    expect(listed(`${old} ${rule("#111")}`)).toBe(false);
    expect(listed(`@layer app { ${rule("#111")} } ${old}`)).toBe(true);
    expect(listed(`@layer app { ${rule("#111 !important")} } ${old}`)).toBe(false);
  });

  it("without a color-scheme, lists only what neither base theme writes today", () => {
    const old = aged(built, "dark").replace(/.*color-scheme.*\n/, "");
    expect(checkThemeCss(old)[0].outdated.map((o) => o.name)).toEqual(DARK_NAMES);
    const oldLight = aged(light, "light").replace(/.*color-scheme.*\n/, "");
    expect(checkThemeCss(oldLight)[0].outdated).toEqual([]);
  });

  // A test for each hue: a pair takes 100ms to make, and all 18 in one test ran into
  // the time limit on a busy machine.
  it.each([0, 45, 90, 180, 250, 315])("finds none in a theme made from a brand of hue %d, whichever way it is written", (hue) => {
    for (const chroma of ["muted", "balanced", "electric"] as const) {
      const pair = deriveTheme({ hue, chroma, mode: "light", radius: 8, name: "b" });
      for (const { mode, customProperties } of [pair.light, pair.dark]) {
        const body = Object.entries(customProperties).map(([name, value]) => `${name}: ${value};`).join(" ");
        expect(checkThemeCss(`[data-psi-theme="b"] { color-scheme: ${mode}; ${body} }`)[0].outdated, `${chroma} ${mode}`).toEqual([]);
      }
    }
  });
});

describe("checkThemeCss: a theme behind another selector (D215)", () => {
  const old = without(acme, /^--psi-fg-success-on-tint$/);
  const as = (selector: string, css = old) => css.replaceAll('[data-psi-theme="acme"]', () => selector);

  it.each([
    ':where([data-psi-theme="acme"])', ':is([data-psi-theme="acme"])', ':root:where([data-psi-theme="acme"])',
    'body[data-psi-theme="acme"]', '*[data-psi-theme="acme"]', ':ROOT[data-psi-theme="acme"]', "[DATA-PSI-THEME='acme' i]",
    ':root [data-psi-theme="acme"]', 'html > body [data-psi-theme="acme"]', ':host([data-psi-theme="acme"])',
    '[data-psi-theme="acme"][data-psi-theme="acme"]', ":where(.nothing, [data-psi-theme=acme])", ':where(:is([data-psi-theme="acme"]))',
  ])("reads %s as the theme itself", (selector) => {
    expect(checkThemeCss(as(selector))).toEqual([{ theme: "acme", missing: ["--psi-fg-success-on-tint"], outdated: [] }]);
  });

  it.each([".dark", "html.dark", '.desk [data-psi-theme="acme"]', '[data-psi-theme="acme"]:not(.a, .b)', "body", ".a\\,b"])(
    "reports a whole theme behind %s under that selector", (selector) => {
      expect(checkThemeCss(as(selector))).toEqual([{ theme: selector, missing: ["--psi-fg-success-on-tint"], outdated: [] }]);
    });

  it("reads rules inside rules, as CSS nesting does", () => {
    const body = old.slice(old.indexOf("{", old.indexOf("[data-psi-theme")) + 1, old.indexOf("}"));
    for (const css of [
      `:root { &[data-psi-theme="acme"] { ${body} } }`,
      `html { [data-psi-theme="acme"] { ${body} } }`,
      `[data-psi-theme="acme"] { & { ${body} } }`,
    ]) {
      expect(checkThemeCss(css), css.slice(0, 40)).toEqual([{ theme: "acme", missing: ["--psi-fg-success-on-tint"], outdated: [] }]);
    }
    expect(checkThemeCss(`.app { &.dark { ${body} } }`)[0].theme).toBe(".app.dark");
    expect(checkThemeCss(`.app { .dark { ${body} } }`)[0].theme).toBe(".app .dark");
  });

  it("does not take a rule that sets a few colours over a theme for one", () => {
    const few = "--psi-bg-primary: #fff; --psi-fg-primary: #000; --psi-fg-secondary: #333;";
    expect(checkThemeCss(`.card { ${few} } .desk [data-psi-theme="acme"] { ${few} } ${acme}`).map((t) => t.theme)).toEqual(["acme"]);
  });

  it.each(['body[data-psi-theme="light"]', ':where([data-psi-theme="dark"])', '[data-psi-theme="light"]', ":root"])(
    "does not take a few colours at %s for a theme: Psi's own file sets the rest", (selector) => {
      const css = `${selector} { --psi-bg-primary: #fff; --psi-fg-primary: #000; }`;
      expect(checkThemeCss(css)).toEqual([]);
      expect(checkThemeCss(`${css} ${old}`).map((t) => t.theme)).toEqual(["acme"]);
    });

  it("reads a whole dark theme for a dark page beside the light one, both on :root", () => {
    const at = (css: string, name: string) => css.replaceAll(new RegExp(`(:root, )?\\[data-psi-theme="${name}"\\]`, "g"), ":root");
    const condition = "@media (prefers-color-scheme: dark)";
    const css = `${at(light, "light")} ${condition} { ${at(aged(without(dark, ON_TINT), "dark"), "dark")} }`;
    const [first, second, ...rest] = checkThemeCss(css);
    expect(rest).toEqual([]);
    expect(first).toEqual({ theme: ":root", missing: [], outdated: [] });
    expect(second).toMatchObject({ theme: ":root", condition });
    expect(second.missing).toHaveLength(3);
    expect(second.outdated.map((o) => o.name)).toEqual(DARK_NAMES);
    // A few colours for a dark page adjust the theme there.
    expect(checkThemeCss(`${at(light, "light")} ${condition} { :root { --psi-bg-primary: #000; --psi-fg-primary: #fff } }`)).toHaveLength(1);
  });

  it("finds the one an older file has beside a theme that is up to date", () => {
    expect(checkThemeCss(`${ember} ${as(".dark")}`).map((t) => [t.theme, t.missing.length])).toEqual([["ember", 0], [".dark", 1]]);
  });
});

describe("psi-theme check (D202)", () => {
  const dir = join(fileURLToPath(new URL(".", import.meta.url)), ".psi-theme-check-tmp");
  mkdirSync(dir, { recursive: true });
  afterAll(() => rmSync(dir, { recursive: true, force: true }));
  const file = (name: string, css: string) => {
    const path = join(dir, name);
    writeFileSync(path, css);
    return path;
  };
  const { version } = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")) as { version: string };

  /** The exit code and everything the command printed. */
  async function check(...args: string[]) {
    const lines: string[] = [];
    const spies = (["log", "error"] as const).map((k) => vi.spyOn(console, k).mockImplementation((...s: unknown[]) => void lines.push(s.join(" "))));
    const code = await run(["check", ...args]);
    for (const spy of spies) spy.mockRestore();
    return { code, text: lines.join("\n") };
  }

  it("exits 0 and says so for an up-to-date file", async () => {
    const { code, text } = await check(file("ok.css", ember));
    expect(code).toBe(0);
    expect(text).toMatch(/ember .*is up to date/);
    expect(text).toContain(version);
  });

  it("exits 1, names what is missing and gives the command that fixes it", async () => {
    const path = file("old.css", without(ember, ON_TINT));
    const { code, text } = await check(path);
    expect(code).toBe(1);
    expect(text).toMatch(/ember .*is out of date/);
    expect(text).toContain("3 colors");
    expect(text).toContain("--psi-fg-danger-on-tint");
    expect(text).toContain("npx psi-theme <definition-module> --name ember --out <file.css>");
  });

  it("exits 1 for a value Psi has changed, and is true of one kept on purpose (D215)", async () => {
    const { code, text } = await check(file("night.css", aged(buildThemeCss("night", night).css, "dark")));
    expect(code).toBe(1);
    expect(text).toContain("It has 8 values that Psi wrote until 0.47.0 changed them:");
    expect(text).toContain("--psi-bg-primary: oklch(from var(--psi-palette-brandNight) 0.15 0.01 h)\n    now oklch(from var(--psi-palette-brandNight) 0.15 calc(c * 0.5) h)");
    expect(text).toContain("npx psi-theme <definition-module> --name night --out <file.css>");
    expect(text).toContain("If your definition sets one of those values on purpose, the new build keeps it");
    expect(text).not.toContain("does not set");
  });

  it("says where to put a theme that stands behind the app's own selector (D215)", async () => {
    const { code, text } = await check(file("class.css", without(ember, ON_TINT).replaceAll('[data-psi-theme="ember"]', ".dark")));
    expect(code).toBe(1);
    expect(text).toContain("--name <theme-name>");
    expect(text).toContain('write .dark where the new file has [data-psi-theme="<theme-name>"]');
  });

  it("tells a tag from a theme's name (D215)", async () => {
    const at = (selector: string) => without(ember, ON_TINT).replaceAll('[data-psi-theme="ember"]', selector);
    const tag = await check(file("tag.css", at("body")));
    expect(tag.text).toContain("--name <theme-name>");
    expect(tag.text).toContain("write body where the new file has");
    const dotted = await check(file("dotted.css", at('[data-psi-theme="acme.v2"]')));
    expect(dotted.text).toContain("--name acme.v2 --out");
    expect(dotted.text).not.toContain("where the new file has");
  });

  it("does not offer a command that would overwrite the file it read, which can hold more than the theme", async () => {
    const path = file("themes.css", `.app { color: red } ${acme} ${without(ember, ON_TINT)}`);
    const { code, text } = await check(path);
    expect(code).toBe(1);
    expect(text).not.toContain(`--out ${path}`);
  });

  it("exits 2 for a file that ends inside a block", async () => {
    const { code, text } = await check(file("cut.css", acme.slice(0, -4)));
    expect(code).toBe(2);
    expect(text).toMatch(/cut\.css.*ends inside/);
  });

  it("tells an app with a copy of Psi's own theme to import it", async () => {
    const { code, text } = await check(file("copy.css", without(dark, ON_TINT)));
    expect(code).toBe(1);
    expect(text).toContain("@handamade/psi-tokens/dark.css");
    expect(text).not.toContain("--name dark");
  });

  it("puts the market presets on one line, in words", async () => {
    const { text } = await check(file("market.css", without(dark, /^--_psi-/)));
    expect(text).toMatch(/up and down.*data-psi-direction/);
    expect(text.match(/--_psi-/g) ?? []).toHaveLength(0);
  });

  it("checks every file it is given and fails if one is out of date", async () => {
    const { code, text } = await check(file("a.css", acme), file("b.css", without(ember, ON_TINT)));
    expect(code).toBe(1);
    expect(text).toMatch(/acme .*is up to date/);
    expect(text).toMatch(/ember .*is out of date/);
  });

  it("exits 2 for a missing file, a file with no theme, and no file", async () => {
    expect((await check(join(dir, "nowhere.css"))).code).toBe(2);
    const none = await check(file("app.css", ".x { color: red }"));
    expect(none.code).toBe(2);
    expect(none.text).toContain("no Psi theme");
    expect((await check()).code).toBe(2);
    expect((await check("--name", "x")).code).toBe(2);
  });

  it("runs through a symlink, as npm installs a command", () => {
    // It used to compare the link's path with its own and exit 0, doing nothing.
    const link = join(dir, "psi-theme.ts");
    symlinkSync(fileURLToPath(new URL("../src/cli/psi-theme.ts", import.meta.url)), link);
    const old = file("link.css", without(ember, /^--psi-fg-danger-on-tint$/));
    const linked = (...args: string[]) =>
      spawnSync(process.execPath, ["--import", "tsx", link, ...args], { encoding: "utf8", cwd: fileURLToPath(new URL("..", import.meta.url)) });
    const { status, stderr } = linked("check", old);
    expect(stderr).toMatch(/does not set a color that/);
    expect(status).toBe(1);
    expect(linked().status).toBe(2);
  }, 30_000);

  it("a file it cannot read outranks one that is out of date", async () => {
    expect((await check(file("c.css", without(ember, ON_TINT)), join(dir, "nowhere.css"))).code).toBe(2);
  });
});
