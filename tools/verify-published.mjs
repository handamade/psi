#!/usr/bin/env node
// Verifies a PUBLISHED release the way a consumer meets it: a scratch npm
// project outside the workspace, installing the real tarballs.
//
// Why this cannot be a CI step and cannot be replaced by an in-repo test:
// pnpm links `@handamade/psi-react` through the filesystem, so the workspace
// never evaluates an `exports` condition and never consults the package's
// public entry point. Two real bugs reached npm through that blind spot:
//
//   D68  `import "@handamade/psi-react/styles"` — the spelling every doc
//        prescribes — was TS2882 in a standard TypeScript + Vite consumer,
//        because ./styles had no `types` condition.
//   D74  IconMoreHorizontal shipped in 0.14.0, and the `row-actions` pattern's
//        preset rendered it, but it was never added to the hand-written
//        re-export list in src/index.ts. The published preset was code nobody
//        could compile.
//
// Both were invisible to `build`, `test`, `lint`, `check-docs-drift` and `vr`.
// D74 in particular slipped past a guard written to catch exactly it, because
// that guard resolved names against the source directory instead of the
// package's public surface. Hence this script's rule: **every assertion here
// reads the installed package, never the repo.**
//
// Usage:
//   node tools/verify-published.mjs            # verifies `latest`
//   node tools/verify-published.mjs 0.14.2     # verifies a specific version
//   node tools/verify-published.mjs --keep     # leave the scratch project

import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync, readFileSync, existsSync, rmSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { concreteSubpaths } from "./lib/exports-map.mjs";
import { presetNames } from "./lib/preset-names.mjs";

const args = process.argv.slice(2);
const keep = args.includes("--keep");
const version = args.find((a) => !a.startsWith("--")) ?? "latest";

const REACT_PKG = "@handamade/psi-react";
const TOKENS_PKG = "@handamade/psi-tokens";
const MCP_PKG = "@handamade/psi-mcp";
const CHARTS_PKG = "@handamade/psi-charts";
/** All six, in the order the docs prescribe. utilities.css is the one that
 * gets forgotten — .psi-container and the reduced-motion zeroing live there.
 * The charts stylesheet is the sixth, for pages that draw charts (D166). */
const STYLESHEETS = [
  `${TOKENS_PKG}/base.css`,
  `${TOKENS_PKG}/light.css`,
  `${TOKENS_PKG}/components.css`,
  `${TOKENS_PKG}/utilities.css`,
  `${REACT_PKG}/styles`,
  `${CHARTS_PKG}/styles`,
];
/** psi-charts was first published with 0.45.0 (D166). */
const CHARTS_SINCE = [0, 45];

const failures = [];
const note = (ok, label, detail = "") => {
  console.log(`  ${ok ? "ok  " : "FAIL"} ${label}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failures.push(label);
};

const run = (cmd, cmdArgs, cwd) =>
  execFileSync(cmd, cmdArgs, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });

/**
 * npm install, retried, with the failure actually legible.
 *
 * Two lessons from 0.19.0, both cheap and both painful at the time.
 *
 * `--silent` used to be passed here. When the install failed the script died
 * with `status: 1` and `stderr: ''` — an execFileSync stack trace and no cause
 * whatsoever. A verification tool that fails opaquely costs more than the bug
 * it guards, so npm's own output is captured and printed on the last attempt.
 *
 * And the failure itself was not a bug: `pnpm release` had published seconds
 * earlier and the registry had not yet served the new version to the install
 * path. That sequence is what the docs prescribe, so the lag is a normal
 * condition rather than an error — hence the retry.
 */
const install = (pkgArgs, cwd, { attempts = 3, waitMs = 5000 } = {}) => {
  for (let attempt = 1; ; attempt++) {
    try {
      return run("npm", ["install", ...pkgArgs], cwd);
    } catch (e) {
      const detail = [String(e.stderr ?? "").trim(), String(e.stdout ?? "").trim()]
        .filter(Boolean)
        .join("\n");
      if (attempt >= attempts) {
        console.log(`  FAIL npm install (${attempt} attempts)`);
        console.log(detail.split("\n").slice(0, 20).map((l) => `       ${l}`).join("\n"));
        throw new Error(`npm install failed after ${attempt} attempts — see output above`, { cause: e });
      }
      console.log(`  ..   npm install attempt ${attempt} failed, retrying in ${waitMs / 1000}s (registry lag after a fresh publish is normal)`);
      execFileSync(process.execPath, ["-e", `setTimeout(()=>{}, ${waitMs})`], { stdio: "ignore" });
    }
  }
};

/**
 * Export names from a compiled entry's declarations: every `export { … }` and
 * `export type { … }`. A name under an inline `type` modifier
 * (`export { A, type AProps }`) is a type, like one in `export type { … }`.
 */
const exportSurface = (dts) => {
  const values = [];
  const types = [];
  for (const m of dts.matchAll(/^export\s+(type\s+)?\{([^}]+)\}/gm)) {
    for (const raw of m[2].split(",").map((n) => n.trim()).filter(Boolean)) {
      const inlineType = /^type\s+/.test(raw);
      const name = raw.replace(/^type\s+/, "").split(/\s+as\s+/).pop();
      (m[1] || inlineType ? types : values).push(name);
    }
  }
  return { values, types };
};

/**
 * Every concrete subpath a consumer can import, read from the INSTALLED
 * package's own `exports` map rather than a list maintained by hand.
 *
 * The hand-maintained list is why this check passed 0.19.0 while never once
 * touching what 0.19.0 shipped: `@handamade/psi-tokens/generate` was a brand
 * new subpath and nothing here knew to look for it. That is the same shape as
 * D68 — a checker only catches the surface it was told about — so the surface
 * is now derived instead of declared.
 *
 * The enumeration itself lives in `lib/exports-map.mjs` and is unit-tested;
 * this reads the installed package.json and hands it over, keeping the
 * script's rule intact: every assertion reads the installed package, never
 * the repo.
 */
const installedSubpaths = (pkg, cwd) =>
  concreteSubpaths(
    pkg,
    JSON.parse(readFileSync(join(cwd, "node_modules", ...pkg.split("/"), "package.json"), "utf8")),
  );

const dir = mkdtempSync(join(tmpdir(), "psi-verify-"));
console.log(`\nVerifying ${REACT_PKG}@${version} in ${dir}\n`);

try {
  // ── Install ──────────────────────────────────────────────────────────
  mkdirSync(join(dir, "src"), { recursive: true });
  writeFileSync(join(dir, "package.json"), JSON.stringify({ name: "psi-verify", private: true, type: "module" }, null, 2));
  install([`${REACT_PKG}@${version}`, `${TOKENS_PKG}@${version}`, `${MCP_PKG}@${version}`, "react", "react-dom"], dir);
  install(["-D", "typescript", "vite", "@vitejs/plugin-react", "@types/react", "@types/react-dom"], dir);

  const installed = JSON.parse(readFileSync(join(dir, "node_modules", REACT_PKG, "package.json"), "utf8"));
  console.log(`  resolved to ${installed.version}\n`);
  const [maj, min] = installed.version.split(".").map(Number);

  // ── D166: psi-charts ships in lockstep from 0.45.0. It is installed at the
  // exact version react resolved to, so `latest` cannot pair a new react with
  // an old charts. A release before it is bisected without charts.
  const withCharts = maj > CHARTS_SINCE[0] || min >= CHARTS_SINCE[1];
  if (withCharts) install([`${CHARTS_PKG}@${installed.version}`], dir);
  else console.log(`  ..   ${installed.version} predates ${CHARTS_PKG}; its checks are skipped\n`);
  const stylesheets = withCharts ? STYLESHEETS : STYLESHEETS.filter((s) => !s.startsWith(CHARTS_PKG));

  // ── LICENSE ships in every tarball (#54's fix, which nothing in-repo checks)
  for (const pkg of [REACT_PKG, TOKENS_PKG, MCP_PKG, ...(withCharts ? [CHARTS_PKG] : [])]) {
    note(existsSync(join(dir, "node_modules", pkg, "LICENSE")), `LICENSE present in ${pkg}`);
  }

  // ── D137: the third-party icon notice ships in psi-react. npm packs LICENSE
  // whatever `files` says, but not this file; a `files` edit that drops it
  // would publish Lucide's and Feather's work without their notices.
  // Releases before 0.37.0 predate the notice, so bisecting one skips this.
  if (maj > 0 || min >= 37) {
    note(
      existsSync(join(dir, "node_modules", REACT_PKG, "THIRD-PARTY-NOTICES.md")),
      `THIRD-PARTY-NOTICES.md present in ${REACT_PKG}`,
    );
  }

  // ── Every export target resolves through the published `exports` map ──
  // Resolution goes through `import.meta.resolve`, not `createRequire().resolve`.
  // The require path honours only the `require` condition, so an import-only
  // subpath fails it — `@handamade/psi-tokens/generate` declares `types` and
  // `import` and nothing else, and reports ERR_PACKAGE_PATH_NOT_EXPORTED under
  // require while being perfectly healthy. Adding the new subpath to the old
  // mechanism would have turned this check red on a good package.
  const specs = [...new Set([
    ...stylesheets,
    `${TOKENS_PKG}/ui-sdk.css`, // D146: optional, resolved only
    `${TOKENS_PKG}/ui-sdk.json`,
    ...installedSubpaths(REACT_PKG, dir),
    ...installedSubpaths(TOKENS_PKG, dir),
    ...(withCharts ? installedSubpaths(CHARTS_PKG, dir) : []),
  ])];
  for (const spec of specs) {
    let ok = true;
    let detail = "";
    try {
      run("node", ["--input-type=module", "-e", `import.meta.resolve(${JSON.stringify(spec)})`], dir);
    } catch (e) {
      ok = false;
      detail = String(e.stderr ?? e).split("\n").find((l) => l.includes("Error")) ?? "unresolved";
    }
    note(ok, `resolves ${spec}`, detail);
  }

  // ── The MCP's tools run from the installed tarball (D129) ─────────────
  // psi-mcp now has runtime dependencies (psi-tokens, @babel/parser) and a
  // baked docs index; only a real install proves they resolve. The HTTP handler
  // is imported too, so @modelcontextprotocol/node resolves from the tarball (D151).
  const smoke = `
import { loadIndex, createStore, themeMarkdown, checkMarkdown } from "${MCP_PKG}";
const index = await loadIndex();
const page = createStore(index).get("component:Button");
if (!page || !page.markdown.includes("## Examples")) throw new Error("get: no Button docs page");
${withCharts ? `const chart = createStore(index).get("component:LineChart");
if (!chart || !chart.markdown.includes('from "${CHARTS_PKG}"')) throw new Error("get: no LineChart docs page importing from ${CHARTS_PKG}");` : ""}
if (!themeMarkdown({ color: "#3b82f6", name: "smoke" }).includes('[data-psi-theme="smoke-dark"]')) throw new Error("theme: no dark rule");
if (!checkMarkdown('<Button size="md">x</Button>', index).includes("invalid-value")) throw new Error("check: missed size=md");
const { createMcpHandler } = await import("${MCP_PKG}/http");
if (typeof createMcpHandler(index) !== "function") throw new Error("http: no handler");
console.log("psi-mcp-ok");
`;
  let mcpOk = true;
  let mcpDetail = "";
  try {
    const out = String(run("node", ["--input-type=module", "-e", smoke], dir));
    mcpOk = out.includes("psi-mcp-ok");
    if (!mcpOk) mcpDetail = out.trim().split("\n")[0];
  } catch (e) {
    mcpOk = false;
    mcpDetail = String(e.stderr ?? e).split("\n").find((l) => l.includes("Error")) ?? "failed";
  }
  note(mcpOk, "psi-mcp get, theme, check and the HTTP handler run from the tarball", mcpDetail);

  // ── The psi-theme command, as npm installs it ────────────────────────
  // D202: npm links node_modules/.bin/psi-theme, and through a link the command
  // did nothing and exited 0. pnpm, which the workspace uses, writes a script
  // with the real path instead, so only this check can see it.
  const theme = spawnSync(join(dir, "node_modules", ".bin", "psi-theme"), ["check", join(dir, "node_modules", TOKENS_PKG, "dist", "light.css")], { encoding: "utf8" });
  if (maj > 0 || min >= 48) {
    note(theme.status === 0 && theme.stdout.includes("is up to date"), "psi-theme check runs from node_modules/.bin", `${theme.stdout}${theme.stderr}`.trim().split("\n")[0]);
  }

  // ── The public export surface, read from the INSTALLED package ────────
  const readSurface = (pkg) => exportSurface(readFileSync(join(dir, "node_modules", pkg, "dist", "index.d.ts"), "utf8"));
  const { values, types } = readSurface(REACT_PKG);
  note(values.length > 0, `parsed export surface`, `${values.length} values, ${types.length} types`);

  // ── The generated consumer ────────────────────────────────────────────
  // Every value is imported AND referenced at runtime, so a name present in
  // the type surface but absent from the JS fails the bundle, not just tsc.
  // One file per package, so names two packages share cannot collide.
  const surfaceFile = (pkg, { values, types }, name) =>
    [
      `import { ${values.join(", ")} } from "${pkg}";`,
      types.length ? `import type { ${types.join(", ")} } from "${pkg}";` : "",
      types.length ? `export type { ${types.join(", ")} };` : "",
      `export const ${name}: unknown[] = [${values.join(", ")}];`,
      `if (${name}.some((v) => v === undefined)) throw new Error("a published export of ${pkg} is undefined at runtime");`,
      "",
    ].filter(Boolean).join("\n");
  writeFileSync(join(dir, "src", "surface.ts"), surfaceFile(REACT_PKG, { values, types }, "surface"));
  const chartsSurface = withCharts ? readSurface(CHARTS_PKG) : null;
  if (chartsSurface) {
    note(
      chartsSurface.values.includes("BarChart"),
      `parsed ${CHARTS_PKG} export surface`,
      `${chartsSurface.values.length} values, ${chartsSurface.types.length} types`,
    );
    writeFileSync(join(dir, "src", "charts-surface.ts"), surfaceFile(CHARTS_PKG, chartsSurface, "chartsSurface"));
  }

  // ── Every identifier a published preset renders must be importable ────
  // This is the check that actually catches D74, and it took two attempts to
  // get right. Importing "every export" cannot catch it: 0.14.0's index.d.ts
  // never mentioned IconMoreHorizontal, so the package was self-consistent and
  // passed. The defect was a mismatch between what `patterns.json` tells a
  // consumer to WRITE and what the package lets them IMPORT — so that is what
  // has to be compared. Both sides read from the installed tarball.
  const patternsPath = join(dir, "node_modules", REACT_PKG, "dist", "patterns.json");
  if (existsSync(patternsPath)) {
    const { patterns } = JSON.parse(readFileSync(patternsPath, "utf8"));
    const unimportable = new Map();
    for (const pattern of patterns) {
      if (!pattern.preset) continue;
      for (const preset of [pattern.preset, pattern.presetWithOptional ?? ""]) {
        const needs = presetNames(preset, REACT_PKG);
        const missing = [...needs.values.filter((n) => !values.includes(n)), ...needs.types.filter((n) => !types.includes(n))];
        for (const name of missing) {
          if (!unimportable.has(name)) unimportable.set(name, new Set());
          unimportable.get(name).add(pattern.id);
        }
      }
    }
    const detail = [...unimportable]
      .map(([name, ids]) => `${name} (${[...ids].join(", ")})`)
      .join("; ");
    note(unimportable.size === 0, "every identifier in a published preset is exported", detail);
  } else {
    note(false, "dist/patterns.json ships in the tarball");
  }

  // The smoke composition adapts to what this version actually exports, so the
  // script can be pointed at an older release to bisect a regression without
  // failing on components that did not exist yet. Only the stylesheet imports
  // and the full-surface import are version-independent — and those are the
  // two things that carried the real bugs.
  const canUse = (n) => values.includes(n);
  const body = [
    canUse("DescriptionList") && canUse("DescriptionItem")
      ? `      <DescriptionList><DescriptionItem term="Exports">{surface.length}</DescriptionItem></DescriptionList>`
      : null,
    canUse("Button")
      ? `      <Button variant="accent" size={40}>{${canUse("IconMoreHorizontal") ? "<IconMoreHorizontal />" : '"Go"'}}</Button>`
      : null,
    canUse("Tag") ? `      <Tag variant="accent" subtle>{surface.length} exports</Tag>` : null,
    chartsSurface ? `      <BarChart data={chartData} label="Smoke" x="m" series={["a"]} width={320} />` : null,
  ].filter(Boolean);
  const smokeImports = ["DescriptionList", "DescriptionItem", "Button", "IconMoreHorizontal", "Tag"].filter(canUse);

  writeFileSync(
    join(dir, "src", "app.tsx"),
    `${stylesheets.map((s) => `import ${JSON.stringify(s)};`).join("\n")}
import { createRoot } from "react-dom/client";
${smokeImports.length ? `import { ${smokeImports.join(", ")} } from "${REACT_PKG}";` : ""}
import { surface } from "./surface.js";
${chartsSurface ? `import { BarChart, type TypedTable } from "${CHARTS_PKG}";
import { chartsSurface } from "./charts-surface.js";

const chartData: TypedTable = {
  columns: [{ key: "m", kind: "time", grain: "month" }, { key: "a", kind: "count" }],
  rows: [{ m: "2026-01", a: 3 }, { m: "2026-02", a: chartsSurface.length }],
};` : ""}

// A real composition, so the bundle exercises components rather than only
// resolving their names.
export function App() {
  return (
    <div className="psi-container">
${body.join("\n")}
    </div>
  );
}

createRoot(document.getElementById("root")!).render(<App />);
`,
  );

  writeFileSync(join(dir, "src", "vite-env.d.ts"), '/// <reference types="vite/client" />\n');
  writeFileSync(
    join(dir, "index.html"),
    '<!doctype html><html><body><div id="root"></div><script type="module" src="/src/app.tsx"></script></body></html>\n',
  );
  writeFileSync(
    join(dir, "tsconfig.json"),
    JSON.stringify(
      {
        compilerOptions: {
          target: "ES2022",
          lib: ["ES2022", "DOM"],
          module: "ESNext",
          // What a Vite consumer actually uses — and the mode under which the
          // D68 `exports`-condition bug appeared.
          moduleResolution: "bundler",
          jsx: "react-jsx",
          strict: true,
          noEmit: true,
          skipLibCheck: true,
        },
        include: ["src"],
      },
      null,
      2,
    ),
  );
  writeFileSync(join(dir, "vite.config.ts"), `import react from "@vitejs/plugin-react";\nexport default { plugins: [react()] };\n`);

  // ── Typecheck: the D68 and D74 gate ───────────────────────────────────
  let tscOut = "";
  let tscOk = true;
  try {
    run("npx", ["tsc", "--noEmit"], dir);
  } catch (e) {
    tscOk = false;
    tscOut = String(e.stdout ?? "").trim();
  }
  note(tscOk, "tsc --noEmit over every published export");
  if (!tscOk) console.log(tscOut.split("\n").slice(0, 20).map((l) => `       ${l}`).join("\n"));

  // ── Bundle: catches a type-only export with no runtime backing ─────────
  let viteOk = true;
  let viteOut = "";
  try {
    run("npx", ["vite", "build", "--logLevel", "error"], dir);
  } catch (e) {
    viteOk = false;
    viteOut = String(e.stderr ?? e.stdout ?? "").trim();
  }
  note(viteOk, "vite build");
  if (!viteOk) console.log(viteOut.split("\n").slice(0, 20).map((l) => `       ${l}`).join("\n"));
} finally {
  if (keep) console.log(`\n  scratch project kept at ${dir}`);
  else rmSync(dir, { recursive: true, force: true });
}

console.log("");
if (failures.length > 0) {
  console.error(`verify-published FAILED (${failures.length}): ${failures.join(", ")}\n`);
  process.exit(1);
}
console.log("verify-published passed — the published package is usable by a real consumer.\n");
