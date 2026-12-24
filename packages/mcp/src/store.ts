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

/** A pattern or topic row in the empty-query overview: a `Brief` without
 * `title`, which for both only repeats the id after its prefix (D100 for
 * patterns, D169 for topics). At the derived intro cap of 0 the title was a
 * quarter of a pattern's row, and the row is all the overview can no longer
 * shorten. */
export type OverviewPatternBrief = Omit<Brief, "title">;

/** What `search()` returns: stored briefs for a keyword query; for the empty
 * query, the overview, where pattern and topic rows are `OverviewPatternBrief`. */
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

/** How the empty-query overview divides its budget across kinds. Topics,
 * patterns, and components grow and cost very differently:
 *
 *   topics   — a fixed, slow-growing set of terse briefs (~90 chars each).
 *              Carries the rules an agent cannot guess, `getting-started`
 *              (the five required CSS imports) above all. Takes its full
 *              cost, unconditionally.
 *   components — verbose (up to 220 chars each) and the only axis that grows
 *              with every release. Also the axis a keyword query recovers
 *              best: search("menu") finds Menu; no query re-derives a house
 *              rule an agent doesn't know exists. One fixed `component:*` row
 *              names every component and states the total (D145); full
 *              briefs only fill budget the patterns leave.
 *   patterns — composition recipes; their stored summaries carry match
 *              phrases for keyword ranking and can run long, so the overview
 *              projects a trimmed copy (see overviewBrief) at a *derived*
 *              per-call cap — the largest that lets every pattern fit
 *              alongside topics and the fixed index rows. The stored,
 *              untrimmed brief is still what score() ranks against.
 *
 * Previously the overview filled topics, then patterns, then components
 * until the budget ran out, so whichever kind was filled last absorbed all
 * catalog growth — three more patterns was enough to starve components from
 * six down to four (D61). Allocating by kind first means catalog growth
 * shortens pattern summaries instead of evicting items off the tail. */

/* D145 revises the component floor. The overview used to reserve room for
 * eight full component briefs (2,289 of 6,000 characters at 0.37.0), which
 * left 24 patterns an intro cap of 0 — one word each — and never said there
 * were 60 components. It now carries one `component:*` row naming every
 * component (about 700 characters, growing ~11 per component) and one
 * `icons:all` row; patterns take what is left at the derived cap, and full
 * component briefs fill whatever budget remains after them. */

const TOPIC_SUMMARIES: Record<string, string> = {
  variants: "When to use each of the 8 variants",
  statusVariants: "Success, warning and danger on a status",
  rules: "Accent budget, sizing, color binding",
  states: "hover, active, disabled, focus formulas",
  typographyDefaults: "Default type combos per role",
  fonts: "Font roles and brand stacks",
  motion: "Durations, easings, reduced motion",
  layout: "Breakpoints, container, z-index",
  recipes: "Recipes: mediaTint, sectionHeader",
  tags: "Tag, StatusTag and badge rules",
  "getting-started": "Install, CSS imports, theme attribute",
  themes: "light|dark|acme|ember, customer themes",
  scales: "Space, size, radius, layout in px",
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
  return `The data of every chart: { columns, rows, partial? }. A column is { key, kind, currency?, decimals?, notation?, signed?, grain?, timeZone? }. Kinds: ${values("kind")}. Time grains: ${values("grain")}. Type ${name}, from @handamade/psi-charts.`;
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

/** Most an overview pattern intro (intent + match phrases + parameter count)
 * may cost. The effective limit is derived per-call (see the empty-query
 * branch): patterns take whatever the budget leaves after topics and the
 * component floor, so a growing catalog shortens summaries instead of
 * evicting items (D61).
 *
 * The `, blocked (gaps: …)` tail is never subject to this cap: it is the
 * backlog signal this cycle exists to publish, and patternSummary() puts it
 * at the END of the string — a length-based slice of the assembled summary
 * would silently drop it for every one of the 13 patterns (all longer than
 * 120 chars), which is exactly the bug this trims to avoid. So the overview
 * projects a pattern's summary from the underlying PatternEntry directly:
 * trim the intro, then always append the tail. */
const OVERVIEW_PATTERN_INTRO_MAX = 120;

/** Trims `s` to at most `limit` chars, backing off to the last word boundary
 * and marking the cut with an ellipsis — never a mid-word fragment that
 * could read as a complete (if coincidental) match phrase. */
function truncateAtWord(s: string, limit: number): string {
  if (s.length <= limit) return s;
  const cut = s.slice(0, limit);
  const lastSpace = cut.lastIndexOf(" ");
  return `${lastSpace > 0 ? cut.slice(0, lastSpace) : cut}…`;
}

function overviewPatternSummary(p: PatternEntry, limit: number): string {
  const intro = truncateAtWord(
    `${p.intent} — ${p.match.join(", ")}, ${p.parameters.length} parameters`,
    limit,
  );
  return p.blocked ? `${intro}, blocked (gaps: ${p.gaps.join(", ")})` : intro;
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
  /** D205: other names a brief answers to: a utility family's classes. */
  const classesOf = new Map(utilities.map((u) => [`utility:${u.name}`, new Set(u.classes)]));

  const patternsById = new Map(index.patterns.map((p) => [p.id, p]));

  /** Overview-only projection: returns `b` unchanged for every kind except
   * topic, which loses its title (D169), and pattern, where it re-derives the summary from the underlying
   * `PatternEntry` (via `overviewPatternSummary`) rather than slicing the
   * already-assembled, full-length `Brief.summary` — so the `blocked (gaps:
   * …)` tail always survives the overview's trim. A pattern row is a new
   * `{id, kind, summary}` object with no `title`, which would only repeat
   * the id (D100); the stored brief kept in `briefs` (and used by score())
   * is never mutated. `limit` is derived per-call by the empty-query branch
   * (D61), not a module constant, so a growing catalog shortens summaries
   * instead of evicting items. */
  function overviewBrief(b: Brief, limit: number): SearchBrief {
    if (b.kind === "topic") return { id: b.id, kind: b.kind, summary: b.summary };
    if (b.kind !== "pattern") return b;
    const pattern = patternsById.get(b.id.slice(PATTERN_PREFIX.length));
    if (!pattern) return b;
    return { id: b.id, kind: b.kind, summary: overviewPatternSummary(pattern, limit) };
  }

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

  function score(brief: Brief, terms: string[]): number {
    let s = 0;
    const title = brief.title.toLowerCase();
    const summary = brief.summary.toLowerCase();
    for (const term of terms) {
      if (title === term || classesOf.get(brief.id)?.has(term)) s += 10;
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

  function search(query: string): SearchBrief[] {
    // A class may be written with its dot: ".psi-sr-only" (D205).
    const terms = query.toLowerCase().split(/\s+/).map((t) => t.replace(/^\.+/, "")).filter(Boolean);
    if (terms.length === 0 && query.trim() !== "") return []; // "..." asks for nothing
    if (terms.length === 0) {
      // D61: allocate before filling. Topics and the index rows (guides,
      // token pages, every component by name, icons — D145) take their full
      // cost, and patterns take the remainder via a derived cap — so catalog
      // growth shortens summaries instead of evicting the tail. Whichever kind was filled last used to absorb all growth;
      // that was the bug. (Tokens are omitted; they are discoverable via
      // query.)
      const fixed: SearchBrief[] = [
        ...briefs.filter((b) => b.kind === "topic").map((b) => overviewBrief(b, 0)),
        {
          id: "guide:*",
          kind: "guide",
          title: "Guides",
          summary: `get guide:<name> — ${Object.keys(index.docs.guides).join(", ")}`,
        },
        {
          id: "tokens:*",
          kind: "tokens",
          title: "Token pages",
          summary: `get tokens:<name> — ${Object.keys(index.docs.tokenPages).join(", ")}`,
        },
        // D145: the totals, and every component by name.
        {
          id: "component:*",
          kind: "component",
          title: "Components",
          summary: `${index.components.length} components — get component:<Name>; search a word for variants and sizes: ${index.components.map((c) => c.name).join(", ")}`,
        },
        {
          id: "icons:all",
          kind: "icons",
          title: "Icons",
          summary: `${index.icons.names.length} icons — get icons:all, or search what it shows ("delete" finds IconTrash)`,
        },
      ];
      const patterns = briefs.filter((b) => b.kind === "pattern");
      const components = briefs.filter((b) => b.kind === "component");

      const fits = (limit: number) =>
        JSON.stringify([...fixed, ...patterns.map((b) => overviewBrief(b, limit))]).length <= RESPONSE_BUDGET;

      let limit = OVERVIEW_PATTERN_INTRO_MAX;
      while (limit > 0 && !fits(limit)) limit -= 1;

      const out: SearchBrief[] = [...fixed, ...patterns.map((b) => overviewBrief(b, limit))];
      for (const component of components) {
        out.push(component);
        if (JSON.stringify(out).length > RESPONSE_BUDGET) {
          out.pop();
          break;
        }
      }
      return out;
    }
    const asked = QUESTIONS.filter((q) => q.asks.every((ask) => ask.test(terms.join(" ")))).map((q) => q.id);
    const ranked = briefs
      .map((b) => ({ b, s: relevance(b, terms) + (asked.includes(b.id) ? 100 : 0) }))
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
      const t = index.tokens.find((t) => t.name.toLowerCase() === name);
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
