export type ThemeName = "light" | "dark" | "acme" | "ember";

export interface PropInfo {
  name: string;
  type: string;
  required: boolean;
  default: string | number | boolean | null;
  description: string;
}

/** D145: one member of a hook's returned interface, or one field of an
 * options interface it takes, as emit-manifest reads them from the source. */
export interface HookMember {
  name: string;
  type: string;
  required: boolean;
  default: string | number | boolean | null;
  description: string;
}

/** D145: a hook's API, from manifest.json's `hooks`. */
export interface HookInfo {
  name: string;
  description: string;
  /** The interface the hook returns, e.g. "ToastHandle". */
  returns: string;
  members: HookMember[];
  /** The interfaces the members take, e.g. ToastOptions. */
  types: Array<{ name: string; fields: HookMember[] }>;
}

/** D187: the shape of the data every chart draws, from the charts manifest's `types`. */
export interface DataTypeInfo {
  name: string;
  /** Types a reader may ask for that this page answers. */
  aliases: string[];
  /** packages/charts/docs/<name>.md, without its leading comment line. */
  doc: string;
}

/** D145: every icon takes the same props; manifest.json's `icons` and `iconDetails`. */
export interface IconsInfo {
  names: string[];
  props: PropInfo[];
  /** The React attribute interface the props extend: "SVGAttributes". */
  attributes: string | null;
  keywords: Record<string, string[]>;
}

export interface ExportInfo {
  name: string;
  description: string;
  props: PropInfo[];
}

export interface Oklch {
  l: number;
  c: number;
  h: number;
  alpha?: number;
}

export const GRADIENT_NAMES = ["hero", "promo", "feature"] as const;
export type GradientName = (typeof GRADIENT_NAMES)[number];

export interface Resolved {
  theme: string;
  colorScheme: string;
  tokens: Record<string, { name: string; oklch: Oklch; hex: string; formula: string; scopes?: string[] }>;
  /** D234 — each gradient, with its texts at their worst point. */
  gradients: Record<GradientName, {
    token: string;
    class: string;
    use: string;
    angle: number;
    mix: string;
    text: string;
    stops: string[];
    contrast: { fg: string; ratio: number; minRatio: number }[];
  }>;
  typography: { name: string; fontSize: number; lineHeight: number; weight: string; cssWeight: number }[];
  display: {
    name: string;
    min: number;
    max: number;
    vw: number;
    lineHeight: number;
    weight: string;
    tracking: number;
    cssWeight: number;
  }[];
  scales: {
    space: number[];
    size: number[];
    radius: number[];
    motion: {
      durations: number[];
      easings: Record<string, string>;
      /** D229 — the easings that are springs: what each is worked out from. */
      springs: Record<string, { stiffness: number; damping: number; fallback: string }>;
      /** D141 — named pairs of the two scales. */
      presets: Record<string, { duration: number; ease: string; intent: string; durationToken: string; easeToken: string }>;
      /** D229 — how far each side of a pressed control comes in, in px. */
      pressGive: number;
    };
    layout: {
      breakpoints: Record<string, number>;
      container: Record<string, number>;
      zIndex: Record<string, number>;
    };
    focusRing: Record<string, number>;
    /** D157 — the shared border width, in px. */
    borderWidth: number;
    /** D215 — how much of a disabled control shows, 0 to 1. */
    disabledOpacity: number;
    /** D161 — the light's default direction and each level's layers. */
    elevation: {
      light: { x: number; y: number };
      levels: Record<string, { colour: "highlight" | "key" | "ambient"; length: number; blur: number; inset?: true }[]>;
    };
    scopes: Record<string, string[]>;
  };
}

/** `@handamade/psi-tokens/ui-sdk.json` (D146). */
export interface UiSdkBridge {
  uiSdkVersion: string;
  layerLine: string;
  tailwindLayerLine: string;
  map: { name: string; value: string; role: string | null }[];
  leftAlone: string[];
}

export interface Guidance {
  variants: { variant: string; intent: string; typicalUse: string }[];
  statusVariants: { variant: string; intent: string; typicalUse: string }[];
  typographyDefaults: Record<string, string>;
  motion: { reducedMotion: string;
    /** D229 */
    spring: { note: string; use: string; avoid: string; reverse: string; theme: string };
    press: { token: string; note: string; off: string };
    /** D215 — the motions no preset covers, with their times. */
    exceptions: { note: string; list: { what: string; motion: string; why: string }[] }; recipes: Record<string, string> };
  layout: { note: string; container: string };
  geometry: {
    note: string;
    sizes: number[];
    /** D189 — a surface inside a surface: the rule, and pairs in px. */
    nestedCorners: { rule: string; pairs: { inner: number; padding: number; outer: number }[] };
    /** D189 — which token turns what off. */
    off: string;
  };
}

export interface ColorToken {
  name: string;
  cssVar: string;
  formula: string;
  byTheme: Record<ThemeName, { hex: string; oklch: string }>;
}

export interface ExampleSource {
  slug: string;
  name: string;
  source: string;
}

export interface GuideSource {
  id: string;
  title: string;
  description: string;
  order: number;
  /** The MDX after its frontmatter, as written. */
  body: string;
}

/** Everything a docs page is built from. The builders in markdown.ts read
 * nothing else, so the site and the MCP's index build produce the same
 * text from the same input. */
export interface DocsInput {
  /** @handamade/psi-react's version. */
  version: string;
  /** @handamade/psi-react's components only, as in "{n} React 19 components" (D166). */
  componentCount: number;
  /** D166: @handamade/psi-charts' components, counted apart. */
  chartComponentCount: number;
  iconCount: number;
  exports: ExportInfo[];
  /** D145. */
  icons: IconsInfo;
  /** D145. */
  hooks: HookInfo[];
  /** D187. */
  types: DataTypeInfo[];
  /** packages/react/docs/<Export>.md (D166: packages/charts/docs/ for a
   * chart), without its leading comment line. */
  generatedDocs: Record<string, string>;
  guidance: Guidance;
  uiSdk: UiSdkBridge;
  resolved: Record<ThemeName, Resolved>;
  examples: ExampleSource[];
  guides: GuideSource[];
}

export interface PatternNodeLike {
  component: string;
  props?: Record<string, unknown>;
  slots?: Record<string, Array<PatternNodeLike | string>>;
  content?: string;
  optional?: string;
  when?: string;
}

export interface PatternLike {
  id: string;
  intent: string;
  match: string[];
  compose: PatternNodeLike;
  parameters: Array<{ key: string; ask: string; options: Array<string | number>; default?: string | number }>;
  content: Record<string, string>;
  gaps: string[];
  blocked: boolean;
  preset: string | null;
  /** D169: the preset is a hand-written module, not rendered from `compose`. */
  authored?: boolean;
  /** D177: the preset with the recipe's optional nodes, when it has any. */
  presetWithOptional?: string;
}

/** Everything the MCP index serves as markdown, built from one DocsInput. */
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
