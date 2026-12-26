import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { BaseIndex, ComponentEntry, DataTypeEntry, HookEntry, Oklch, PatternEntry, PropDoc, TokenEntry, UpgradeEntry } from "./types.js";

const THEMES = ["light", "dark", "acme", "ember"];

export interface BuildInputs {
  tokensDist: string;
  reactDist: string;
  reactDocs: string;
  /** D166: @handamade/psi-charts' dist/ and docs/, read like react's. */
  chartsDist: string;
  chartsDocs: string;
  version: string;
  /** D183: every release's upgrade notes, newest first (scripts/read-upgrades.ts). */
  upgrades: UpgradeEntry[];
}

const REACT = "@handamade/psi-react";
const CHARTS = "@handamade/psi-charts";

/** Release-versioned onboarding facts; travels with the index (spec: topics). */
export const GETTING_STARTED = {
  install: "npm install @handamade/psi-tokens @handamade/psi-react",
  /** `buildIndex` adds the charts' names, from their manifest (D205). */
  charts: "npm install @handamade/psi-charts",
  cssImports: [
    "@handamade/psi-tokens/base.css",
    "@handamade/psi-tokens/<theme>.css — one per theme you use (light|dark|acme|ember)",
    "@handamade/psi-tokens/components.css",
    "@handamade/psi-tokens/utilities.css — REQUIRED: .psi-container + the reduced-motion rule (every duration 0.01ms)",
    "@handamade/psi-react/styles — REQUIRED: component CSS. Separate export; the JS never " +
      "imports it for you. Without it every component renders unstyled (HAN-17 finding).",
    "@handamade/psi-charts/styles — only on pages that draw charts: chart CSS. Without it every " +
      "chart renders unstyled; development builds warn.",
  ],
  themeAttribute: 'Set data-psi-theme="light|dark|acme|ember" on <html> or a subtree root.',
  rules:
    "Sizes are px numbers (24 | 32 | 40 | 48), never S/M/L. Variants are flat " +
    "(accent, accent-subtle, neutral, neutral-subtle, ghost, danger, danger-subtle, outline; on Button also buy, sell); " +
    "one accent per visual group (Tags exempt, D40); danger on an action only for a destructive one; " +
    "on a status (StatusTag, Tag, Banner, InlineAlert, Toast) it means failed, contradictory or blocking (D173). " +
    "Never hardcode colors — bind var(--psi-*).",
};

/** Theme mechanics; travels with the index (spec: topics). */
export const THEMES_TOPIC = {
  themes: [...THEMES],
  attribute: 'Set data-psi-theme="light|dark|acme|ember" on <html> or a subtree root.',
  switching:
    "Theme CSS files are scoped under [data-psi-theme] and co-import safely — " +
    "import every theme you switch between at runtime.",
  customerThemes:
    "light/dark are the core pair; acme and ember are customer brand themes " +
    "(OKLCH formula overrides, same semantic token names).",
  outOfDate:
    "A theme file an app builds itself lacks the colors a newer Psi adds, and shows another theme's instead. " +
    "Run `npx psi-theme check <file.css>` after an upgrade (exit 1 names what is missing), and build the theme again. " +
    "See guide:theming.",
};

/** Shape of a component record in `packages/react/dist/manifest.json`. */
interface ManifestComponent {
  name: string;
  description: string;
  props: PropDoc[];
  slots: Array<{
    name: string;
    accepts: { components?: string[]; contracts?: string[] };
    cardinality: string;
    order?: number;
  }>;
  attributes: string | null;
  forwardsRest: boolean | null;
  accessibleName: { oneOf: string[] } | null;
}

interface AttributesFile {
  sets: string[][];
  components: Record<string, number>;
  icons?: number;
}

/** The export surface, as verify-published reads it: every `export { … }`
 * and `export type { … }` in a compiled entry's declarations, with an inline
 * `type` modifier (`export { A, type AProps }`) dropped from the name. */
function exportNames(dts: string): string[] {
  const names = [...dts.matchAll(/^export\s+(?:type\s+)?\{([^}]+)\}/gm)].flatMap((m) =>
    m[1]
      .split(",")
      .map((n) => n.trim().replace(/^type\s+/, "").split(/\s+as\s+/).pop()!)
      .filter(Boolean),
  );
  return [...new Set(names)].sort();
}

/** Shape of `packages/tokens/dist/resolved/<theme>.json`. */
interface ResolvedTheme {
  tokens: Record<string, { formula: string; oklch: Oklch; hex: string }>;
  scales: Record<string, unknown>;
}

async function readJson(path: string): Promise<unknown> {
  return JSON.parse(await readFile(path, "utf8"));
}

export async function buildIndex(inputs: BuildInputs): Promise<BaseIndex> {
  const manifest = (await readJson(join(inputs.reactDist, "manifest.json"))) as {
    components: ManifestComponent[];
    icons: string[];
    iconDetails: { props: PropDoc[]; attributes: string | null; keywords: Record<string, string[]> };
    hooks: HookEntry[];
    contracts: Record<string, string[]>;
  };
  // Fail-fast is deliberate: requires @handamade/psi-react built first — same posture
  // as the manifest/guidance reads above.
  const patternsFile = (await readJson(join(inputs.reactDist, "patterns.json"))) as {
    patterns: PatternEntry[];
  };
  const attributes = (await readJson(join(inputs.reactDist, "attributes.json"))) as AttributesFile;
  const reactExports = exportNames(await readFile(join(inputs.reactDist, "index.d.ts"), "utf8"));
  // D166: the charts package ships the same three artifacts, and its data's types (D187).
  const chartsManifest = (await readJson(join(inputs.chartsDist, "manifest.json"))) as {
    components: ManifestComponent[];
    types: DataTypeEntry[];
  };
  const chartsAttributes = (await readJson(join(inputs.chartsDist, "attributes.json"))) as AttributesFile;
  const chartsExports = exportNames(await readFile(join(inputs.chartsDist, "index.d.ts"), "utf8"));
  const guidance = (await readJson(join(inputs.tokensDist, "guidance.json"))) as Record<
    string,
    unknown
  >;
  const resolved: Record<string, ResolvedTheme> = {};
  for (const theme of THEMES) {
    resolved[theme] = (await readJson(
      join(inputs.tokensDist, "resolved", `${theme}.json`),
    )) as ResolvedTheme;
  }

  // One attributeSets array for both packages: the charts' set indices are
  // offset by react's set count, so every attributeSet stays valid into it.
  const offset = attributes.sets.length;
  const sources = [
    { pkg: REACT, components: manifest.components, docs: inputs.reactDocs, sets: attributes.components, offset: 0 },
    { pkg: CHARTS, components: chartsManifest.components, docs: inputs.chartsDocs, sets: chartsAttributes.components, offset },
  ] as const;
  const components: ComponentEntry[] = [];
  for (const source of sources) {
    for (const c of source.components) {
      const set = source.sets[c.name];
      components.push({
        name: c.name,
        package: source.pkg,
        description: c.description,
        props: c.props,
        slots: c.slots,
        attributes: c.attributes,
        attributeSet: set === undefined ? null : set + source.offset,
        forwardsRest: c.forwardsRest,
        accessibleName: c.accessibleName,
        doc: await readFile(join(source.docs, `${c.name}.md`), "utf8"),
      });
    }
  }

  const light = resolved.light;
  const tokens: TokenEntry[] = Object.keys(light.tokens).map((name) => ({
    name,
    formula: light.tokens[name].formula,
    values: Object.fromEntries(
      THEMES.map((t) => [
        t,
        { oklch: resolved[t].tokens[name].oklch, hex: resolved[t].tokens[name].hex },
      ]),
    ),
  }));

  return {
    version: inputs.version,
    themes: [...THEMES],
    components,
    tokens,
    patterns: patternsFile.patterns,
    scales: light.scales,
    attributeSets: [...attributes.sets, ...chartsAttributes.sets],
    contracts: manifest.contracts,
    exports: reactExports,
    packages: { [REACT]: reactExports, [CHARTS]: chartsExports },
    icons: {
      names: manifest.icons,
      props: manifest.iconDetails.props,
      attributes: manifest.iconDetails.attributes,
      attributeSet: attributes.icons ?? null,
      keywords: manifest.iconDetails.keywords,
    },
    hooks: manifest.hooks,
    types: chartsManifest.types,
    upgrades: inputs.upgrades,
    topics: {
      ...guidance,
      "getting-started": {
        ...GETTING_STARTED,
        charts: `${GETTING_STARTED.charts} — ${chartsManifest.components.map((c) => c.name).join(", ")} on visx 4`,
      },
      themes: THEMES_TOPIC,
      scales: light.scales,
    },
  };
}
