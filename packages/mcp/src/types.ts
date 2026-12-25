export interface PropDoc {
  name: string;
  type: string;
  required: boolean;
  default: unknown;
  description: string;
}

/** D166: the npm packages whose components the index serves. */
export type PsiPackage = "@handamade/psi-react" | "@handamade/psi-charts";

export interface ComponentEntry {
  name: string;
  /** The package that exports it, and the one to import it from (D166). */
  package: PsiPackage;
  description: string;
  props: PropDoc[];
  /** Full generated markdown doc (includes the a11y/keyboard table). */
  doc: string;
  /** Authored slot contracts (D45): what each named slot accepts, how
   * many, in what order. Empty for components with no slots. */
  slots: Array<{
    name: string;
    accepts: { components?: string[]; contracts?: string[] };
    cardinality: string;
    order?: number;
  }>;
  /** The React attribute interface its props extend, e.g. "ButtonHTMLAttributes"; null when none (D129). */
  attributes: string | null;
  /** Index into PsiIndex.attributeSets: the attribute names it passes through. */
  attributeSet: number | null;
  /** Whether an attribute it does not list reaches its element, read from its
   * source (D205). False: `data-*` and `aria-*` are lost too, though TypeScript
   * accepts them. null: the source does not say. Absent in an older index. */
  forwardsRest?: boolean | null;
  /** At least one of these attributes must be present (D129). */
  accessibleName: { oneOf: string[] } | null;
}

export interface Oklch { l: number; c: number; h: number; alpha?: number }

export interface TokenEntry {
  name: string;
  formula: string;
  values: Record<string, { oklch: Oklch; hex: string }>;
}

/** A single node in a pattern's `compose` tree: a component instance, its
 * props (which may hold `{param:key}` / `{content:key}` placeholders), and
 * its slot fills (nested nodes or string literals / placeholders). Mirrors
 * `packages/react/scripts/patterns.ts`'s `PatternNode` — the shape emitted
 * into `packages/react/dist/patterns.json` (D47). */
export interface PatternNode {
  component: string;
  props?: Record<string, unknown>;
  slots?: Record<string, Array<PatternNode | string>>;
  content?: string;
  /** D177: when to add this node; `preset` leaves it out. */
  optional?: string;
  /** D177: the boolean input that shows this node. */
  when?: string;
}

export interface PatternParameter {
  key: string;
  ask: string;
  options: Array<string | number>;
  default?: string | number;
}

/** Shape of one entry in `packages/react/dist/patterns.json` (D47/D48):
 * an authored composition recipe plus its build-time validation/render
 * results (`gaps`, `blocked`, `preset`). */
export interface PatternEntry {
  id: string;
  intent: string;
  match: string[];
  compose: PatternNode;
  parameters: PatternParameter[];
  content: Record<string, string>;
  /** D143: state the pattern owns, when it has any. */
  state?: Array<{ key: string; initial: string | number | boolean | null | []; type?: string }>;
  /** D143: values and callbacks its caller supplies, when it has any. */
  inputs?: Array<{ key: string; type: string; story?: string | number | boolean }>;
  /** D177: refs the preset declares, when it has any. */
  refs?: Array<{ key: string; element: string }>;
  /** D177: ids the preset generates, when it has any. */
  ids?: Array<{ key: string }>;
  gaps: string[];
  blocked: boolean;
  preset: string | null;
  /** D169: the preset is a hand-written module, not rendered from `compose`. */
  authored?: boolean;
  /** D177: the preset with the recipe's optional nodes, when it has any. */
  presetWithOptional?: string;
}

/** Everything the MCP index serves as markdown, built from one DocsInput.
 * A mirror of `@handamade/psi-docs`' `DocsPages`: src/ never imports that
 * package, so tsc does not compile its TS source (D129). */
export interface DocsPages {
  overview: string;
  /** By page slug. */
  components: Record<string, { title: string; members: string[]; hooks: string[]; markdown: string }>;
  /** D187: by type name, e.g. "TypedTable". */
  types: Record<string, { aliases: string[]; markdown: string }>;
  /** By token page slug; title is e.g. "Color tokens". */
  tokenPages: Record<string, { title: string; markdown: string }>;
  /** By guide id. */
  guides: Record<string, { title: string; description: string; markdown: string }>;
  /** By token name, e.g. "bgPrimary". */
  tokens: Record<string, string>;
  /** By pattern id. */
  patterns: Record<string, string>;
  /** By topic name. */
  topics: Record<string, string>;
  /** D145: the roster page, and one page per icon by name. */
  icons: { all: string; byName: Record<string, string> };
}

/** D145: every icon takes the same props (manifest.json's `iconDetails`). */
export interface IconsEntry {
  /** Every icon export, sorted. */
  names: string[];
  props: PropDoc[];
  /** The React attribute interface the props extend: "SVGAttributes". */
  attributes: string | null;
  /** Index into PsiIndex.attributeSets: the SVG attributes an icon passes through. */
  attributeSet: number | null;
  /** A few words per icon: what it shows, what it is for. */
  keywords: Record<string, string[]>;
}

/** D145: a hook's API, read from its source (manifest.json's `hooks`). */
export interface HookEntry {
  name: string;
  description: string;
  /** The interface it returns, e.g. "ToastHandle". */
  returns: string;
  members: Array<{ name: string; type: string; required: boolean; default: string | number | boolean | null; description: string }>;
  types: Array<{
    name: string;
    fields: Array<{ name: string; type: string; required: boolean; default: string | number | boolean | null; description: string }>;
  }>;
}

/** D187: the types of a chart's data, from the charts manifest's `types`. */
export interface DataTypeEntry {
  name: string;
  description: string;
  fields: HookEntry["members"];
}

/** D183: one release's upgrade notes, from the changelogs. `notes` is empty
 * when its changesets said there is nothing an app can notice, and null for a
 * release from before the notes. */
export interface UpgradeEntry {
  version: string;
  notes: string[] | null;
}

export interface PsiIndex {
  version: string;
  themes: string[];
  components: ComponentEntry[];
  tokens: TokenEntry[];
  patterns: PatternEntry[];
  scales: Record<string, unknown>;
  topics: Record<string, unknown>;
  /** Attribute names components pass through to their element, deduplicated (D129). */
  attributeSets: string[][];
  /** Slot contract name → member components (src/contracts.json). */
  contracts: Record<string, string[]>;
  /** Every name @handamade/psi-react exports, values and types. */
  exports: string[];
  /** D166: each Psi package specifier, with every name it exports, sorted.
   * `exports` stays react's, so its readers keep their meaning. */
  packages: Record<string, string[]>;
  /** D145. */
  icons: IconsEntry;
  /** D145. */
  hooks: HookEntry[];
  /** D187. */
  types: DataTypeEntry[];
  /** D183: every release, newest first, with what an app can notice after it. */
  upgrades: UpgradeEntry[];
  /** Every docs page and every single-token, pattern and topic page, as
   * markdown, baked from @handamade/psi-docs at publish time (D129). */
  docs: DocsPages;
}

/** What `buildIndex` returns: the index before its docs are baked. */
export type BaseIndex = Omit<PsiIndex, "docs">;
