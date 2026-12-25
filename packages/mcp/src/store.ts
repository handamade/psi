import { closest, typos } from "./nearest.js";
import type { ComponentEntry, DataTypeEntry, HookEntry, PatternEntry, PsiIndex } from "./types.js";
import { upgradePage } from "./upgrades.js";
import { utilitiesOf } from "./utilities.js";

export interface Brief {
  id: string;
  kind: DocKind;
  title: string;
  summary: string;
}

/**
 * What a pattern or topic row of the overview was until 0.49.0, when it had
 * one row for each of them (D100, D169).
 *
 * @deprecated Every row of the overview is a `Brief` now (D216).
 */
export type OverviewPatternBrief = Omit<Brief, "title">;

/** What `search()` returns: a `Brief` for each hit, and for the empty query
 * the overview, one `Brief` for each kind. */
export type SearchBrief = Brief | OverviewPatternBrief;

export type DocKind = "component" | "tokens" | "guide" | "token" | "pattern" | "topic" | "icon" | "icons" | "hook" | "type" | "upgrade" | "utility";

export interface Page {
  id: string;
  kind: DocKind;
  title: string;
  markdown: string;
}

export interface Store {
  search(query: string): SearchBrief[];
  get(id: string): Page | null;
  /** The three ids nearest an unknown one, for the error message. */
  suggest(id: string): string[];
}

const MAX_RESULTS = 20;

/** Documented search-response budget: "serialized result <= 6000 characters
 * (~1.5k tokens)" (docs/superpowers/plans/2026-07-18-agent-access-plan.md),
 * asserted by __tests__/store.test.ts's "stays within the response budget". */
const RESPONSE_BUDGET = 6000;

/* The overview (the answer to an empty query) is one row for each kind (D216).
 *
 * It is a consumer agent's first call, so it has to say that a part exists;
 * `get` and a keyword search say the rest. Each row names every id of its
 * kind, a few words beside the ones whose name does not say enough. Written
 * once in a row, `"id": "pattern:"` and `"kind": "pattern"` no longer cost 45
 * characters for each of 31 patterns and 18 topics, which is what had the
 * answer 9 characters from its limit.
 *
 * Earlier shapes filled the budget kind by kind, so whichever came last paid
 * for the catalog's growth: components fell from six to four (D61), then
 * pattern summaries to one word (D145). Now only the words about a pattern
 * give way, for all patterns alike, and only once the budget is spent. */

const TOPIC_SUMMARIES: Record<string, string> = {
  variants: "When to use each",
  statusVariants: "Success, warning, danger",
  rules: "Accent budget, sizing, color binding",
  states: "Hover, active, focus",
  typographyDefaults: "Default type per role",
  fonts: "Font roles, stacks",
  motion: "Durations, easings",
  layout: "Breakpoints, container, z-index",
  recipes: "mediaTint, sectionHeader",
  tags: "Tag, StatusTag, badges",
  "getting-started": "Install, CSS imports",
  themes: "light|dark|acme|ember, your own",
  scales: "Space, size, radius in px",
  charts: "Chart colours. Data: type:TypedTable",
  market: "Up, down, buy, sell",
  // D205: these three said "Guidance topic", and the overview has no character to spare.
  elevation: "Shadow levels",
  geometry: "Sizes, corners",
  utilities: "Utility classes",
};

function componentSummary(c: ComponentEntry): string {
  const axis = (name: string) => c.props.find((p) => p.name === name)?.type;
  const parts: string[] = [];
  if (c.description) parts.push(c.description);
  const variants = axis("variant");
  const sizes = axis("size");
  if (variants) parts.push(`variants: ${variants.replaceAll('"', "")}`);
  if (sizes) parts.push(`sizes: ${sizes}`);
  if (!variants && !sizes) parts.push(`props: ${c.props.map((p) => p.name).slice(0, 6).join(", ")}`);
  return parts.join(" — ").slice(0, 220);
}

function iconSummary(keywords: string[]): string {
  return `Icon: ${keywords.join(", ")}`;
}

function hookSummary(h: HookEntry): string {
  return `Hook returning ${h.returns}: ${h.members.map((m) => `${m.name}()`).join(", ")}. ${h.description}`.slice(0, 220);
}

/** D187: the kinds and grains, so a search tells an agent what a column can be. */
function typeSummary(name: string, types: DataTypeEntry[]): string {
  const column = types.find((t) => t.name === "Column")?.fields ?? [];
  const values = (field: string) => (column.find((f) => f.name === field)?.type ?? "").replaceAll('"', "").replaceAll(" | ", ", ");
  return `The data of every chart: { columns, rows, partial? }. A column is { key, kind, currency?, decimals?, notation?, signed?, grain?, timeZone?, showTimeZone? }. Kinds: ${values("kind")}. Time grains: ${values("grain")}. Type ${name}, from @handamade/psi-charts.`;
}

/** D202: a question whose words are common ones, so that they match other
 * titles ("out" is in "Layout"). Every expression must match for its page to
 * come first. */
const QUESTIONS: { id: string; asks: RegExp[] }[] = [
  { id: "guide:theming", asks: [/\bthem(e|es|ing)\b/, /\b(out[\s-]of[\s-]date|up[\s-]to[\s-]date|outdated|stale|older|rebuild|files?|after (an )?upgrad\w+)\b/] },
];

function patternSummary(p: PatternEntry): string {
  let summary = `${p.intent} — ${p.match.join(", ")}, ${p.parameters.length} parameters`;
  if (p.blocked) summary += `, blocked (gaps: ${p.gaps.join(", ")})`;
  return summary;
}

/** The most the overview says of one pattern. The effective limit is derived
 * per call, so a catalog that outgrows the budget shortens these words and
 * keeps every name (D61). */
const OVERVIEW_PATTERN_INTRO_MAX = 40;

/** Trims `s` to at most `limit` chars, backing off to the last word boundary
 * and marking the cut with an ellipsis — never a mid-word fragment that
 * could read as a complete (if coincidental) match phrase. */
function truncateAtWord(s: string, limit: number): string {
  if (s.length <= limit) return s;
  const cut = s.slice(0, limit);
  const lastSpace = cut.lastIndexOf(" ");
  return `${lastSpace > 0 ? cut.slice(0, lastSpace) : cut}…`;
}

/** One pattern in the overview: its id and the start of its intent, up to the
 * first pause that leaves at least two words. The `blocked (gaps: …)` tail is the list of what Psi lacks, so
 * no limit ever cuts it. */
function overviewPattern(p: PatternEntry, limit: number): string {
  const intent = p.intent.replace(/^(An?|The) /, "");
  const clause = intent.match(/^\S+ .*?(?=[,.:;()]| — |$)/)?.[0].trim() ?? intent;
  const intro = limit > 0 ? truncateAtWord(clause, limit) : "";
  return [p.id, intro && `(${intro})`, p.blocked && `blocked (gaps: ${p.gaps.join(", ")})`].filter(Boolean).join(" ");
}

/** D216: the custom property a semantic token is, as the token build names it. */
function cssName(token: string): string {
  return `--psi-${token.replace(/([a-z0-9])([A-Z])/g, "$1-$2").toLowerCase()}`;
}

/** The Psi custom property in a word: `--psi-bg-primary` out of `var(--psi-bg-primary);`. */
function customProperty(word: string): string | null {
  return word.match(/--psi-[a-z0-9]+(?:-[a-z0-9]+)*/)?.[0] ?? null;
}

/** D187: psi-react's other exports for formatting, all told on useFormat's page. */
const FORMAT_NAMES = new Set(["formatValue", "parseTime", "ParsedTime", "PsiFormats", "ValueKind", "NumberNotation", "TimeGrain"].map((n) => n.toLowerCase()));

/** D205: every icon has this word in its name, so on its own it tells none apart. */
const ICON_WORDS = new Set(["icon", "icons"]);

/** The heading of the page `get("<kind>:*")` returns. */
const KIND_TITLES: Record<Exclude<DocKind, "icon" | "icons" | "upgrade">, string> = {
  component: "Components",
  tokens: "Token pages",
  guide: "Guides",
  token: "Tokens",
  pattern: "Patterns",
  topic: "Topics",
  hook: "Hooks",
  type: "Types",
  utility: "Utility classes",
};

/** How many pages a custom property that is no semantic token finds. */
const PROPERTY_PAGES = 5;
const PATTERN_PREFIX = "pattern:";
const UPGRADE_ALL = "upgrade:all";
/** The longest summary on a line of a `<kind>:*` page. */
const LIST_LINE = 140;

export function createStore(index: PsiIndex): Store {
  const pageOf = new Map<string, string>();
  for (const [slug, page] of Object.entries(index.docs.components)) {
    for (const member of page.members) pageOf.set(member, slug);
  }
  for (const c of index.components) {
    if (!pageOf.has(c.name)) throw new Error(`psi-mcp: export "${c.name}" has no docs page`);
  }
  // D145: every exported hook is documented on a component page.
  const hookPage = new Map<string, string>();
  for (const [slug, page] of Object.entries(index.docs.components)) {
    for (const h of page.hooks ?? []) hookPage.set(h, slug);
  }
  // D166: every package's exports; an index from before it has only react's.
  const allExports = index.packages ? Object.values(index.packages).flat() : index.exports;
  for (const name of allExports.filter((e) => /^use[A-Z]/.test(e))) {
    if (!hookPage.has(name)) throw new Error(`psi-mcp: hook "${name}" is on no docs page`);
  }

  const utilities = utilitiesOf(index);
  /** Other names a brief answers to: a utility family's classes (D205), and
   * a token's CSS name without `--psi-` (D216). */
  const aliasesOf = new Map<string, Set<string>>([
    ...utilities.map((u) => [`utility:${u.name}`, new Set(u.classes)] as const),
    ...index.tokens.map((t) => [`token:${t.name}`, new Set([cssName(t.name).slice("--psi-".length)])] as const),
  ]);

  const tokenByCss = new Map(index.tokens.map((t) => [cssName(t.name), t.name]));

  const briefs: Brief[] = [
    ...index.components.map((c) => ({
      id: `component:${c.name}`,
      kind: "component" as const,
      title: c.name,
      summary: componentSummary(c),
    })),
    ...index.patterns.map((p) => ({
      id: `${PATTERN_PREFIX}${p.id}`,
      kind: "pattern" as const,
      title: p.id,
      summary: patternSummary(p),
    })),
    ...Object.keys(index.topics).map((name) => ({
      id: `topic:${name}`,
      kind: "topic" as const,
      title: name,
      summary: TOPIC_SUMMARIES[name] ?? "Guidance topic",
    })),
    ...Object.entries(index.docs.guides).map(([id, g]) => ({
      id: `guide:${id}`,
      kind: "guide" as const,
      title: g.title,
      summary: g.description,
    })),
    ...Object.entries(index.docs.tokenPages).map(([slug, p]) => ({
      id: `tokens:${slug}`,
      kind: "tokens" as const,
      title: p.title,
      summary: `Psi's ${p.title.toLowerCase()} with values in every theme.`,
    })),
    ...index.tokens.map((t) => ({
      id: `token:${t.name}`,
      kind: "token" as const,
      title: t.name,
      summary: t.formula,
    })),
    ...index.icons.names.map((name) => ({
      id: `icon:${name}`,
      kind: "icon" as const,
      title: name,
      summary: iconSummary(index.icons.keywords[name] ?? []),
    })),
    {
      id: "icons:all",
      kind: "icons" as const,
      title: "Icons",
      summary: `All ${index.icons.names.length} icons with their keywords and shared props.`,
    },
    ...index.hooks.map((h) => ({
      id: `hook:${h.name}`,
      kind: "hook" as const,
      title: h.name,
      summary: hookSummary(h),
    })),
    ...Object.keys(index.docs.types).map((name) => ({
      id: `type:${name}`,
      kind: "type" as const,
      title: name,
      summary: typeSummary(name, index.types),
    })),
    ...utilities.map((u) => ({
      id: `utility:${u.name}`,
      kind: "utility" as const,
      title: u.name,
      summary: u.summary,
    })),
    {
      id: UPGRADE_ALL,
      kind: "upgrade" as const,
      title: "Upgrade notes",
      summary:
        "What an app can notice after an upgrade, by release (DOM, focus, names, sizes). " +
        "get upgrade:<the version you have>, or upgrade:<from>..<to>.",
    },
  ];

  /** D216: every page an app can read about a custom property, the likeliest first. */
  const pages: { id: string; own: string; markdown: string }[] = [
    ...Object.entries(index.docs.components).map(([slug, p]) => ({ id: `component:${p.members[0]}`, own: `--psi-${slug}-`, markdown: p.markdown })),
    ...Object.entries(index.docs.tokenPages).map(([slug, p]) => ({ id: `tokens:${slug}`, own: "", markdown: p.markdown })),
    ...Object.entries(index.docs.guides).map(([id, g]) => ({ id: `guide:${id}`, own: "", markdown: g.markdown })),
    ...Object.entries(index.docs.topics).map(([id, markdown]) => ({ id: `topic:${id}`, own: "", markdown })),
  ];
  const PAGE_ORDER = ["tokens", "component", "guide", "topic"];

  /** D216: what a custom property is: the semantic token of that name, or
   * those whose names start with it, or the pages that tell it. A page may
   * name only the family (`--psi-button-*`), so the name is shortened a word
   * at a time until a page has it. */
  function idsOfProperty(property: string): string[] {
    const exact = tokenByCss.get(property);
    if (exact) return [`token:${exact}`];
    const family = [...tokenByCss].filter(([css]) => css.startsWith(`${property}-`)).map(([, name]) => `token:${name}`);
    if (family.length > 0) return family;
    // `--psi-button-radius` belongs to Button's page, whether or not it names it.
    const own = pages.filter((p) => p.own && property.startsWith(p.own) && p.markdown.includes(p.own)).sort((a, z) => z.own.length - a.own.length)[0];
    const words = property.slice("--psi-".length).split("-");
    const parts = words.map((_, n) => `--psi-${words.slice(0, words.length - n).join("-")}`);
    // The name or its family first, then a page with a sibling (`-control-32-` for `-control-40-`).
    for (const named of [...parts.map((p) => new RegExp(`${p}(?:-\\*|(?![\\w-]))`)), ...parts.map((p) => new RegExp(`${p}-`))]) {
      const found = pages.filter((p) => named.test(p.markdown));
      if (found.length === 0) continue;
      const rank = (p: (typeof pages)[number]) => (p === own ? 0.5 : PAGE_ORDER.indexOf(p.id.split(":")[0]));
      return [...new Set(own ? [own, ...found] : found)].sort((a, z) => rank(a) - rank(z)).slice(0, PROPERTY_PAGES).map((p) => p.id);
    }
    return own ? [own.id] : [];
  }

  function score(brief: Brief, terms: string[]): number {
    let s = 0;
    const title = brief.title.toLowerCase();
    const summary = brief.summary.toLowerCase();
    for (const term of terms) {
      if (title === term || aliasesOf.get(brief.id)?.has(term)) s += 10;
      else if (title.includes(term)) s += 5;
      if (summary.includes(term)) s += 1;
    }
    return s;
  }

  /** D205: "icon" beside other words counts only for what one of those finds.
   * "payment icon" listed the icons from A to Z. The page of all icons still
   * answers to it. */
  function relevance(brief: Brief, terms: string[]): number {
    const telling = terms.filter((t) => !ICON_WORDS.has(t));
    if (telling.length === 0 || telling.length === terms.length || brief.kind === "icons") return score(brief, terms);
    return score(brief, telling) === 0 ? 0 : score(brief, terms);
  }

  /** One row for each kind, in the order an app needs them. */
  function overview(): Brief[] {
    const row = (kind: DocKind, summary: string, id = `${kind}:*`): Brief => ({
      id,
      kind,
      title: kind === "icon" || kind === "icons" ? "Icons" : kind === "upgrade" ? "Upgrade notes" : KIND_TITLES[kind],
      summary,
    });
    const topics = Object.keys(index.topics).map((name) => (TOPIC_SUMMARIES[name] ? `${name} (${TOPIC_SUMMARIES[name]})` : name));
    const list = (names: string[]) => names.join(", ");
    const rows = (limit: number) => [
      row("topic", `Rules. Read getting-started first. get topic:<name>: ${topics.join("; ")}`),
      row("guide", `get guide:<name>: ${list(Object.keys(index.docs.guides))}`),
      row("component", `${index.components.length} components. get component:<Name>: ${list(index.components.map((c) => c.name))}`),
      row("pattern", `${index.patterns.length} recipes with code. get pattern:<name>: ${index.patterns.map((p) => overviewPattern(p, limit)).join("; ")}`),
      row("icons", `${index.icons.names.length} icons. Search what one shows: "delete" finds IconTrash`, "icons:all"),
      row("tokens", `get tokens:<name>: ${list(Object.keys(index.docs.tokenPages))}`),
      row("token", `${index.tokens.length} semantic colours. Search bgPrimary or --psi-bg-primary`),
      row("hook", `get hook:<name>: ${list(index.hooks.map((h) => h.name))}`),
      row("type", `get type:<name>: ${list(Object.keys(index.docs.types))} (the data of every chart)`),
      row("utility", "CSS classes for layout, text and colour. Search one, such as psi-gap-8"),
      row("upgrade", "What an app can notice after an upgrade. get upgrade:<the version you have>", UPGRADE_ALL),
    ];
    let limit = OVERVIEW_PATTERN_INTRO_MAX;
    while (limit > 0 && JSON.stringify(rows(limit)).length > RESPONSE_BUDGET) limit -= 1;
    return rows(limit);
  }

  function search(query: string): SearchBrief[] {
    // A class may be written with its dot: ".psi-sr-only" (D205).
    const terms = query.toLowerCase().split(/\s+/).map((t) => t.replace(/^\.+/, "")).filter(Boolean);
    if (terms.length === 0 && query.trim() !== "") return []; // "..." asks for nothing
    if (terms.length === 0) return overview();
    const asked = QUESTIONS.filter((q) => q.asks.every((ask) => ask.test(terms.join(" ")))).map((q) => q.id);
    // D216: a custom property's token or pages come first, in their own order.
    const properties = terms.map(customProperty).filter((p) => p !== null);
    const named = [...new Set(properties.flatMap(idsOfProperty))];
    const ranked = briefs
      .map((b) => ({ b, s: relevance(b, terms) + (asked.includes(b.id) ? 100 : 0) + (named.includes(b.id) ? 1000 - named.indexOf(b.id) : 0) }))
      .filter((x) => x.s > 0)
      .sort((a, z) => z.s - a.s)
      .slice(0, MAX_RESULTS)
      .map((x) => x.b);
    // D132: a query's results fill to the budget too, best first. A common
    // word ("button") matches more components as the catalog grows, and the
    // cap on the count alone let the response outgrow the budget the overview
    // keeps. The lowest-scored hits are the ones that fall off.
    const out: SearchBrief[] = [];
    for (const brief of ranked) {
      out.push(brief);
      if (JSON.stringify(out).length > RESPONSE_BUDGET) {
        out.pop();
        break;
      }
    }
    return out;
  }

  /** D205: `guide:*` and the like, as the overview writes them: the kind's ids, a line each. */
  function listOf(kind: string): Page | null {
    if (kind === "icon" || kind === "icons") return get("icons:all");
    if (kind === "upgrade") return get(UPGRADE_ALL);
    if (!Object.hasOwn(KIND_TITLES, kind)) return null;
    const title = KIND_TITLES[kind as keyof typeof KIND_TITLES];
    const rows = briefs.filter((b) => b.kind === kind);
    if (rows.length === 0) return null;
    const lines = rows.map((b) => `- \`${b.id}\` — ${kind === "guide" ? `${b.title}. ` : ""}${truncateAtWord(b.summary.replace(/\s+/g, " "), LIST_LINE)}`);
    return { id: `${kind}:*`, kind: kind as DocKind, title, markdown: `# ${title}\n\n${rows.length} ids for the get tool.\n\n${lines.join("\n")}\n` };
  }

  function get(id: string): Page | null {
    // D216: a token by its CSS name, as an app's stylesheet has it.
    const property = customProperty(id.toLowerCase());
    if (property) {
      const token = tokenByCss.get(property);
      return token ? get(`token:${token}`) : null;
    }
    const [prefix, rest] = id.includes(":") ? id.split(/:(.*)/s) : [null, id];
    const name = (rest ?? id).toLowerCase();
    if (prefix !== null && name === "*") return listOf(prefix);
    const want = (kind: DocKind) => prefix === null || prefix === kind;

    // Bare names resolve in the pre-D129 order first (component, token,
    // pattern, topic), then the new kinds, so no existing bare id changes.
    if (want("component")) {
      const c = index.components.find((c) => c.name.toLowerCase() === name);
      const slug = c ? pageOf.get(c.name)! : Object.hasOwn(index.docs.components, name) ? name : null;
      if (slug) {
        const page = index.docs.components[slug];
        return { id: `component:${c?.name ?? page.members[0]}`, kind: "component", title: page.title, markdown: page.markdown };
      }
    }
    if (want("token")) {
      const css = tokenByCss.get(`--psi-${name}`);
      const t = index.tokens.find((t) => t.name.toLowerCase() === name) ?? index.tokens.find((t) => t.name === css);
      if (t) return { id: `token:${t.name}`, kind: "token", title: t.name, markdown: index.docs.tokens[t.name] };
    }
    if (want("pattern")) {
      const p = index.patterns.find((p) => p.id.toLowerCase() === name);
      if (p) return { id: `pattern:${p.id}`, kind: "pattern", title: p.id, markdown: index.docs.patterns[p.id] };
    }
    if (want("topic")) {
      const key = Object.keys(index.topics).find((k) => k.toLowerCase() === name);
      if (key) return { id: `topic:${key}`, kind: "topic", title: key, markdown: index.docs.topics[key] };
    }
    if (want("tokens")) {
      const page = Object.hasOwn(index.docs.tokenPages, name) ? index.docs.tokenPages[name] : undefined;
      if (page) return { id: `tokens:${name}`, kind: "tokens", title: page.title, markdown: page.markdown };
    }
    if (want("guide")) {
      const guide = Object.hasOwn(index.docs.guides, name) ? index.docs.guides[name] : undefined;
      if (guide) return { id: `guide:${name}`, kind: "guide", title: guide.title, markdown: guide.markdown };
    }
    if (want("icon")) {
      const icon = index.icons.names.find((n) => n.toLowerCase() === name);
      if (icon) return { id: `icon:${icon}`, kind: "icon", title: icon, markdown: index.docs.icons.byName[icon] };
    }
    if ((prefix === "icons" && name === "all") || (prefix === null && name === "icons")) {
      return { id: "icons:all", kind: "icons", title: "Icons", markdown: index.docs.icons.all };
    }
    if (want("hook")) {
      const hook = index.hooks.find((h) => h.name.toLowerCase() === name);
      const slug = hook && hookPage.get(hook.name);
      if (hook && slug) {
        return { id: `hook:${hook.name}`, kind: "hook", title: hook.name, markdown: index.docs.components[slug].markdown };
      }
    }
    if (want("type")) {
      const found = Object.entries(index.docs.types).find(([type, t]) => [type, ...t.aliases].some((n) => n.toLowerCase() === name));
      if (found) return { id: `type:${found[0]}`, kind: "type", title: found[0], markdown: found[1].markdown };
      // An interface a hook takes (ValueFormat, ToastOptions) is tabled on the hook's page.
      const hook = index.hooks.find((h) => [h.returns, ...h.types.map((t) => t.name)].some((n) => n.toLowerCase() === name))?.name ?? (FORMAT_NAMES.has(name) ? "useFormat" : null);
      if (hook) return get(`hook:${hook}`);
    }
    if (want("utility")) {
      const wanted = name.replace(/^\./, "");
      // `utility:gap` can only mean `psi-gap-*`; a bare `gap` could mean anything.
      const names = prefix === "utility" ? [wanted, `${wanted}-*`, `psi-${wanted}`, `psi-${wanted}-*`] : [wanted];
      const found = utilities.find((u) => names.some((n) => u.name === n || u.classes.includes(n)));
      if (found) return { id: `utility:${found.name}`, kind: "utility", title: found.name, markdown: found.markdown };
    }
    // D183: not in the overview, which has no room for a row; the get tool's
    // description names it, and a search for "upgrade" finds it.
    if (prefix === "upgrade" || (prefix === null && name === "upgrade")) {
      const page = upgradePage(prefix === null ? "all" : name, index.upgrades);
      if (page) return { ...page, kind: "upgrade" };
    }
    return null;
  }

  const allIds = [
    ...index.components.map((c) => `component:${c.name}`),
    ...index.tokens.map((t) => `token:${t.name}`),
    ...index.patterns.map((p) => `pattern:${p.id}`),
    ...Object.keys(index.topics).map((k) => `topic:${k}`),
    ...Object.keys(index.docs.tokenPages).map((s) => `tokens:${s}`),
    ...Object.keys(index.docs.guides).map((g) => `guide:${g}`),
    ...index.icons.names.map((n) => `icon:${n}`),
    "icons:all",
    ...index.hooks.map((h) => `hook:${h.name}`),
    ...Object.keys(index.docs.types).map((t) => `type:${t}`),
    ...utilities.map((u) => `utility:${u.name}`),
  ];

  // Built once: bare name → every id that shares it (topic:motion and tokens:motion).
  const byBare = new Map<string, string[]>();
  for (const full of allIds) {
    const bare = full.split(/:(.*)/s)[1];
    byBare.set(bare, [...(byBare.get(bare) ?? []), full]);
  }
  const bareNames = [...byBare.keys()];

  function suggest(id: string): string[] {
    if (id.startsWith("upgrade:")) return [UPGRADE_ALL];
    const property = customProperty(id.toLowerCase());
    const told = property ? idsOfProperty(property).slice(0, 3) : [];
    if (told.length > 0) return told;
    const [prefix, rest] = id.includes(":") ? id.split(/:(.*)/s) : [null, id];
    const bare = rest || id;
    // D205: a near miss of the kind that was asked for comes before a nearer
    // name of another kind.
    const sameKind = bareNames.filter((b) => byBare.get(b)!.includes(`${prefix}:${b}`));
    const own = typos(bare, sameKind).map((b) => `${prefix}:${b}`);
    return [...new Set([...own, ...closest(bare, bareNames, 3).flatMap((b) => byBare.get(b)!)])].slice(0, 3);
  }

  return { search, get, suggest };
}
