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
    expect(checkThemeCss(css)).toEqual([{ theme, missing: [] }]);
  });

  it("names exactly the colours an older build lacks", () => {
    expect(checkThemeCss(without(ember, ON_TINT))).toEqual([
      { theme: "ember", missing: ["--psi-fg-success-on-tint", "--psi-fg-warning-on-tint", "--psi-fg-danger-on-tint"] },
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
    const colours = written.filter((name) => !name.startsWith("--psi-palette-"));
    expect([...missing, "--psi-bg-primary", "--psi-fg-primary"].sort()).toEqual(colours.sort());
  });

  it("does not ask for fonts, component overrides or Psi's own palette names", () => {
    const bare: CustomerTheme = { palette: customerThemes.acme.palette, slots: customerThemes.acme.slots };
    const css = buildThemeCss("bare", bare).css;
    expect(css).not.toMatch(/--psi-font-|--psi-palette-sapphire|psi\.components/);
    expect(checkThemeCss(css)).toEqual([{ theme: "bare", missing: [] }]);
  });

  it("reads a minified file", () => {
    expect(checkThemeCss(minified(ember))).toEqual([{ theme: "ember", missing: [] }]);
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
      expect(checkThemeCss(`${old} ${condition} { ${added} }`)).toEqual([{ theme: "acme", missing: expect.objectContaining({ length: 3 }) }]);
    }
    expect(checkThemeCss(`@media (prefers-color-scheme: dark) { ${dark} }`)).toEqual([{ theme: "dark", missing: [] }]);
    // A minifier's block for browsers that know a colour space sets a few again.
    expect(checkThemeCss(`${acme} @supports (color: lab(0% 0 0)) { [data-psi-theme="acme"] { --psi-bg-primary: red; --psi-fg-primary: red } }`))
      .toEqual([{ theme: "acme", missing: [] }]);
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
      expect(checkThemeCss(css)).toEqual([{ theme: "acme", missing: ["--psi-fg-success-on-tint"] }]);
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
    expect(checkThemeCss(rooted)).toEqual([{ theme: ":root", missing: [] }]);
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
    expect(stderr).toMatch(/needs a color that/);
    expect(status).toBe(1);
    expect(linked().status).toBe(2);
  }, 30_000);

  it("a file it cannot read outranks one that is out of date", async () => {
    expect((await check(file("c.css", without(ember, ON_TINT)), join(dir, "nowhere.css"))).code).toBe(2);
  });
});
