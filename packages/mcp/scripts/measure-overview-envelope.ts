/**
 * Measures how far the catalog can grow before the empty-query overview has
 * to say less (D61, D216).
 *
 * The overview is one row for each kind of page. It always names every id;
 * what gives way at the 6000-character budget is the words beside each
 * pattern. This prints what each row costs today, then sweeps two kinds of
 * growth: patterns, and components with patterns at the rate they have been
 * added. It exits with 1 if a name is dropped or the budget is passed, which
 * is a regression and not an edge.
 *
 * Synthesis repeats the real catalog with new ids of a realistic length: a
 * pattern costs its id and up to 40 characters, a component its name.
 *
 * Usage (from the repo root, Node 24 — see .nvmrc):
 *   pnpm --filter @handamade/psi-mcp exec tsx scripts/measure-overview-envelope.ts
 *
 * Requires `pnpm build` to have produced packages/react/dist and
 * packages/tokens/dist, same as the store tests.
 */
import { fileURLToPath } from "node:url";
import { buildIndex } from "../src/index-builder.js";
import { withDocs } from "./bake-docs.js";
import { readUpgrades } from "./read-upgrades.js";
import { createStore } from "../src/store.js";
import type { PsiIndex } from "../src/types.js";

const pkgs = fileURLToPath(new URL("../..", import.meta.url));
const RESPONSE_BUDGET = 6000;

const index = withDocs(
  await buildIndex({
    tokensDist: `${pkgs}tokens/dist`,
    reactDist: `${pkgs}react/dist`,
    reactDocs: `${pkgs}react/docs`,
    chartsDist: `${pkgs}charts/dist`,
    chartsDocs: `${pkgs}charts/docs`,
    version: "0.0.0-measure",
    upgrades: await readUpgrades(pkgs),
  }),
);

const rows = createStore(index).search("");
console.log(`today: ${JSON.stringify(rows).length} of ${RESPONSE_BUDGET} characters, ${index.patterns.length} patterns, ${index.components.length} components\n`);
for (const row of rows) console.log(`${String(JSON.stringify(row).length).padStart(6)}  ${row.id}`);

function grow(patterns: number, components: number): PsiIndex {
  const slug = Object.keys(index.docs.components)[0];
  const names = Array.from({ length: components }, (_, n) => `ExtraPart${n}`);
  const page = index.docs.components[slug];
  return {
    ...index,
    patterns: [
      ...index.patterns,
      ...Array.from({ length: patterns }, (_, n) => ({ ...index.patterns[n % index.patterns.length], id: `new-pattern-${n}` })),
    ],
    components: [...index.components, ...names.map((name) => ({ ...index.components[0], name }))],
    docs: {
      ...index.docs,
      components: { ...index.docs.components, [slug]: { ...page, members: [...page.members, ...names] } },
    },
  };
}

let broken = false;
function measure(patterns: number, components: number): { size: number; words: number } {
  const grown = grow(patterns, components);
  const briefs = createStore(grown).search("");
  const size = JSON.stringify(briefs).length;
  const summary = (id: string) => briefs.find((b) => b.id === id)?.summary ?? "";
  const lost = [
    ...grown.patterns.filter((p) => !summary("pattern:*").includes(p.id)).map((p) => p.id),
    ...grown.components.filter((c) => !summary("component:*").includes(c.name)).map((c) => c.name),
  ];
  if (lost.length > 0 || size > RESPONSE_BUDGET) {
    broken = true;
    console.error(`!! +${patterns} patterns, +${components} components: ${size} characters, lost ${lost.join(", ") || "nothing"}`);
  }
  const words = Math.max(0, ...[...summary("pattern:*").matchAll(/ \((?!gaps)([^)]*)\)/g)].map((m) => m[1].length));
  return { size, words };
}

const full = measure(0, 0).words;
console.log("\n| more patterns | more components | characters | longest words for a pattern |\n|---|---|---|---|");
let edge: string | null = null;
for (let n = 0; n <= 60; n += 5) {
  const { size, words } = measure(n, n * 3);
  if (words < full) edge ??= `${n} more patterns and ${n * 3} more components`;
  console.log(`| ${n} | ${n * 3} | ${size} | ${words} |`);
  if (words === 0) break;
}
console.log(`\nthe words first get shorter at: ${edge ?? "never in range"}`);
if (broken) process.exitCode = 1;
