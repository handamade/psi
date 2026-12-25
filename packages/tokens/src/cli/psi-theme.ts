#!/usr/bin/env node
// D81 — psi-theme <definition> --name <name> [--out <file>]
// The definition is an ES module whose default export is a CustomerTheme.
// Exit codes: 0 built · 1 refused by a gate or invalid · 2 usage error.
// D202 — psi-theme check <file.css>...
// Exit codes: 0 up to date · 1 a theme lacks something, or has a value Psi has
// changed since (D215) · 2 usage error, a file
// that cannot be read, or one with no theme in it.
import { readFileSync, realpathSync, writeFileSync } from "node:fs";
import { resolve as resolvePath } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { inspectThemeCss } from "../theme/check.js";
import { buildThemeCss, type CustomerTheme } from "../theme/index.js";

const USAGE = `usage: psi-theme <definition-module> --name <theme-name> [--out <file.css>]
       psi-theme check <file.css>...`;

function installedVersion(): string {
  // Two levels up from src/cli and from dist/cli alike.
  const url = new URL("../../package.json", import.meta.url);
  return (JSON.parse(readFileSync(url, "utf8")) as { version: string }).version;
}

type Inspected = ReturnType<typeof inspectThemeCss>[number];

const inFile = (file: string, { theme, condition }: Inspected) => `${theme} (${file}${condition ? `, ${condition}` : ""})`;

/** What one out-of-date theme lacks or still has, what that does, and how to fix it. */
function report(file: string, result: Inspected, version: string): string {
  const { theme, named, missing, outdated } = result;
  // Private names, two presets of six: say what they are for, not what they are called.
  const presets = missing.filter((name) => name.startsWith("--_psi-"));
  const colors = missing.filter((name) => !name.startsWith("--_psi-"));
  const lines = [`psi-theme: ${inFile(file, result)} is out of date with @handamade/psi-tokens ${version}.`];
  if (missing.length > 0) {
    lines.push(`It does not set ${missing.length === 1 ? "a color" : `${missing.length} colors`} that this version needs:`, ...colors.map((name) => `  ${name}`));
    if (presets.length > 0) lines.push(`  the up and down colors that data-psi-direction switches between (${presets.length} values)`);
    lines.push("Where one is missing, the page shows another theme's color, which can be unreadable, or none.");
  }
  for (const release of [...new Set(outdated.map((o) => o.changedIn))]) {
    const old = outdated.filter((o) => o.changedIn === release);
    lines.push(`It has ${old.length === 1 ? "a value" : `${old.length} values`} that Psi wrote until ${release} changed ${old.length === 1 ? "it" : "them"}:`,
      ...old.map((o) => `  ${o.name}: ${o.value}\n    now ${o.now}`));
  }
  const page = theme === ":root";
  if (theme === "light" || theme === "dark") {
    lines.push(`This is a copy of Psi's own theme. Import @handamade/psi-tokens/${theme}.css instead.`);
  } else {
    lines.push(`Build the theme again with the installed version, and put the result in place of the old rules:\n  npx psi-theme <definition-module> --name ${named ? theme : "<theme-name>"} --out <file.css>`);
    if (!named && !page) lines.push(`Then write ${theme} where the new file has [data-psi-theme="<theme-name>"].`);
    if (outdated.length > 0) lines.push("If your definition sets one of those values on purpose, the new build keeps it, and it is not listed again.");
  }
  return lines.join("\n");
}

function check(files: readonly string[]): number {
  if (files.length === 0 || files.some((file) => file.startsWith("--"))) {
    console.error(USAGE);
    return 2;
  }
  const version = installedVersion();
  let code = 0;
  for (const file of files) {
    let themes: Inspected[];
    try {
      themes = inspectThemeCss(readFileSync(file, "utf8"));
    } catch (e) {
      console.error(`psi-theme: cannot read ${file}: ${(e as Error).message}`);
      code = 2;
      continue;
    }
    if (themes.length === 0) {
      console.error(`psi-theme: no Psi theme in ${file}. Give it the CSS file that psi-theme or buildThemeCss wrote, or the one your app loads.`);
      code = 2;
    }
    for (const theme of themes) {
      if (theme.missing.length === 0 && theme.outdated.length === 0) {
        console.log(`psi-theme: ${inFile(file, theme)} is up to date with @handamade/psi-tokens ${version}.`);
      } else {
        console.error(report(file, theme, version));
        code = Math.max(code, 1);
      }
    }
  }
  return code;
}

export async function run(argv: readonly string[]): Promise<number> {
  if (argv[0] === "check") return check(argv.slice(1));
  const args = [...argv];
  const take = (flag: string): string | undefined => {
    const i = args.indexOf(flag);
    if (i === -1) return undefined;
    const value = args[i + 1];
    args.splice(i, 2);
    return value;
  };
  const name = take("--name");
  const out = take("--out");
  const definition = args[0];
  if (!definition || !name || args.length !== 1) {
    console.error(USAGE);
    return 2;
  }

  let theme: CustomerTheme;
  try {
    const mod = (await import(pathToFileURL(resolvePath(definition)).href)) as { default?: CustomerTheme };
    if (!mod.default) throw new Error(`${definition} has no default export`);
    theme = mod.default;
  } catch (e) {
    console.error(`psi-theme: cannot load ${definition}: ${(e as Error).message}`);
    return 2;
  }

  try {
    const { css, warnings } = buildThemeCss(name, theme);
    for (const w of warnings) console.warn(`psi-theme: warning [${name}] ${w}`);
    if (out) writeFileSync(out, css);
    else process.stdout.write(css);
    return 0;
  } catch (e) {
    console.error(`psi-theme: ${(e as Error).message}`);
    return 1;
  }
}

// Run when executed as a program, not when imported by a test. D202: npm
// installs a command as a symlink, and Node reports the link here but the real
// file in import.meta.url. Compared as they stand, the command did nothing.
function isProgram(): boolean {
  try {
    return realpathSync(process.argv[1] ?? "") === realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
}

if (isProgram()) {
  run(process.argv.slice(2)).then((code) => process.exit(code));
}
