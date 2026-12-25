// Guards hand-written prose against the generated component/pattern
// inventories: README counts must match manifest.json / patterns.json
// (Station 6 of the 2026-07-15 inspection — the "8 components" drift
// survived two full cycles).
import { readdir, readFile } from "node:fs/promises";
import { rangeProblems } from "./lib/decision-range.mjs";
import { isChangesetFile } from "./lib/release-status.mjs";
import { EXCUSED, sectionProblem } from "./lib/upgrade-notes.mjs";

const manifest = JSON.parse(
  await readFile("packages/react/dist/manifest.json", "utf8"),
);
const nc = manifest.components.length;
const ni = manifest.icons.length;

// D166: @handamade/psi-charts counts its own components.
const chartsManifest = JSON.parse(
  await readFile("packages/charts/dist/manifest.json", "utf8"),
);
const ncc = chartsManifest.components.length;

const patterns = JSON.parse(
  await readFile("packages/react/dist/patterns.json", "utf8"),
);
const np = patterns.patterns.length;

const { version: pkgVersion } = JSON.parse(
  await readFile("packages/react/package.json", "utf8"),
);

const claims = [
  ["README.md", /(\d+) React 19 components/, nc],
  ["packages/react/README.md", /(\d+) React 19 components/, nc],
  ["packages/react/llms.txt", /(\d+) React 19 components/, nc],
  ["packages/mcp/README.md", /(\d+) React 19 components/, nc],
  // D209: both had said 38 for seven icons.
  ["README.md", /(\d+) icons/, ni],
  ["packages/react/llms.txt", /Icons \((\d+)\)/, ni],
  ["packages/react/llms.txt", /(\d+) composition patterns/, np],
  ["packages/mcp/README.md", /(\d+) composition patterns/, np],
  ["packages/mcp/llms.txt", /(\d+) composition patterns/, np],
  ["packages/charts/README.md", /(\d+) chart components/, ncc],
  ["packages/charts/llms.txt", /(\d+) chart components/, ncc],
  // D76: the public site is a prose artifact too. It stated "18 components"
  // across six releases precisely because nothing here looked at apps/site.
  // These entries are belt-and-braces over virtual:psi-facts — the plugin makes
  // a wrong number inexpressible, and this makes a reintroduced literal fail CI.
  // Mode "must-not-hardcode": the healthy source has no typed digit for the
  // regex to find (the count is a template-literal expression, not a
  // literal) — a missing match is the fix, not drift. A *present* match that
  // disagrees with the manifest still fails below: that is what catches a
  // reintroduced literal. Rows without this mode keep the original behavior,
  // where a missing match is itself DRIFT.
  // The homepage sections (D133) read counts from virtual:psi-facts; a
  // literal reintroduced into any of them is drift.
  ...["Hero", "Surfaces", "BuiltWithPsi", "HowItsBuilt"].flatMap((n) => [
    [`apps/site/src/home/${n}.astro`, /(\d+) components/, nc, "must-not-hardcode"],
    [`apps/site/src/home/${n}.astro`, /(\d+) icons/, ni, "must-not-hardcode"],
  ]),
  // D76 spec: "What stays hand-written (release notes) joins the
  // check-docs-drift claims list." UPDATES is entirely hand-written and is
  // the exact artifact that rotted for six releases (it said 0.8.0 while
  // main shipped 0.14.1). Entries are added at the top (see the file's own
  // header comment), so the first `title: "..."` match in the array literal
  // is the newest entry. Mode "version-string": extract a semver from that
  // title and compare it against package.json's version as a *string*, not
  // a number — versions aren't numeric and a numeric compare would silently
  // coerce "0.14.10" and "0.14.1" to the same NaN-safe falsy mismatch in
  // stranger ways than a plain string diff.
  [
    "apps/site/src/content/updates.ts",
    /title:\s*"([^"]*)"/,
    pkgVersion,
    "version-string",
  ],
];

let failed = false;
for (const [file, re, expected, mode] of claims) {
  const text = await readFile(file, "utf8");
  const m = text.match(re);

  if (mode === "version-string") {
    if (!m) {
      console.error(`DRIFT: ${file} has no match for ${re}`);
      failed = true;
      continue;
    }
    const versionMatch = m[1].match(/\d+\.\d+\.\d+/);
    if (!versionMatch) {
      console.error(
        `DRIFT: ${file}'s newest UPDATES entry title ("${m[1]}") has no ` +
          `extractable version number, so it cannot be checked against ` +
          `packages/react/package.json (${expected}). Give the newest entry ` +
          `a title that leads with its version, e.g. "${expected} — ...".`,
      );
      failed = true;
      continue;
    }
    if (versionMatch[0] !== expected) {
      console.error(
        `DRIFT: ${file}'s newest UPDATES entry claims ${versionMatch[0]}, ` +
          `but packages/react/package.json is ${expected}. The release feed ` +
          `is behind the release — add (or fix) the entry for ${expected}.`,
      );
      failed = true;
    }
    continue;
  }

  if (!m) {
    if (mode === "must-not-hardcode") continue;
    console.error(`DRIFT: ${file} has no match for ${re}`);
    failed = true;
  } else if (Number(m[1]) !== expected) {
    console.error(`DRIFT: ${file} claims ${m[1]}, expected ${expected} (${re})`);
    failed = true;
  }
}

// D121: every guide is prose a reader trusts, and new guides appear without
// anyone remembering to list them here. Walk the folder instead of naming
// files: a count typed into any guide fails, whatever the guide is called.
const guidesDir = "packages/docs/guides";
for (const file of (await readdir(guidesDir)).filter((f) => f.endsWith(".mdx"))) {
  const text = await readFile(`${guidesDir}/${file}`, "utf8");
  for (const [re, expected] of [
    [/(\d+) (?:React 19 )?components/, nc],
    [/(\d+) icons/, ni],
    [/(\d+) composition patterns/, np],
  ]) {
    const m = text.match(re);
    if (m && Number(m[1]) !== expected) {
      console.error(`DRIFT: ${guidesDir}/${file} claims ${m[1]}, expected ${expected} (${re})`);
      failed = true;
    }
  }
}

// D183: a pending changeset is prose too, and its last part is what an app
// reads before it upgrades.
for (const file of (await readdir(".changeset")).filter(isChangesetFile).sort()) {
  if (EXCUSED.includes(file)) continue;
  const problem = sectionProblem({ file, text: await readFile(`.changeset/${file}`, "utf8") });
  if (problem) {
    console.error(`UPGRADE NOTES: ${problem}\n`);
    failed = true;
  }
}

// D208: CLAUDE.md says which decision numbers are taken; the specs know.
const specsDir = "docs/superpowers/specs";
const specs = await Promise.all(
  (await readdir(specsDir)).filter((f) => f.endsWith(".md")).map(async (file) => ({ file, text: await readFile(`${specsDir}/${file}`, "utf8") })),
);
for (const problem of rangeProblems(await readFile("CLAUDE.md", "utf8"), specs)) {
  console.error(`DRIFT: ${problem}`);
  failed = true;
}

if (failed) process.exit(1);
console.log(`docs drift check passed: ${nc} components, ${ncc} chart components, ${np} patterns stated consistently`);
