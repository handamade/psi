import { readFileSync } from "node:fs";
import { describe, it, expect, beforeAll } from "vitest";
import { createStore, type Store } from "../src/store.js";
import type { PsiIndex } from "../src/types.js";
import { loadTestIndex } from "./test-index.js";

let store: Store;
let index: PsiIndex;

beforeAll(async () => {
  index = await loadTestIndex();
  store = createStore(index);
});

describe("search", () => {
  function synthesizePatterns(count: number) {
    return {
      ...index,
      patterns: [
        ...index.patterns,
        ...Array.from({ length: count }, (_, n) => ({
          ...index.patterns[n % index.patterns.length],
          id: `synthetic-pattern-${n}`,
        })),
      ],
    };
  }

  /** The names an index row lists, without what it says of each. */
  function namesIn(briefs: { id: string; summary: string }[], id: string): string[] {
    const list = briefs.find((b) => b.id === id)!.summary.replace(/^.*?:<name>: /, "");
    return list.split("; ").map((entry) => entry.split(" ")[0]);
  }

  it("ranks the Button component first for 'button'", () => {
    const briefs = store.search("button");
    expect(briefs[0].id).toBe("component:Button");
    expect(briefs[0].summary).toContain("accent");
  });

  it("finds tokens and topics", () => {
    expect(store.search("bgPrimary").some((b) => b.id === "token:bgPrimary")).toBe(true);
    expect(store.search("variants").some((b) => b.id === "topic:variants")).toBe(true);
  });

  it("resolves scale and theme queries to their topics (HAN-16)", () => {
    expect(store.search("space").some((b) => b.id === "topic:scales")).toBe(true);
    expect(store.search("radius").some((b) => b.id === "topic:scales")).toBe(true);
    expect(store.search("themes").some((b) => b.id === "topic:themes")).toBe(true);
    expect(store.get("topic:themes")!.markdown).toContain("ember");
    expect(store.get("topic:scales")!.markdown).toContain("space");
  });

  it("stays within the response budget", () => {
    for (const q of ["", "button", "color", "a"]) {
      expect(JSON.stringify(store.search(q)).length).toBeLessThanOrEqual(6000);
    }
    // The overview is the response that grows with the catalog, so it is
    // held to the budget at the grown sizes the envelope tests use as well
    // (D61, D100), not only at today's.
    for (const extra of [3, 14]) {
      const grown = createStore(synthesizePatterns(extra) as typeof index);
      expect(JSON.stringify(grown.search("")).length).toBeLessThanOrEqual(6000);
    }
  });

  it("fills a query's results to the budget, best first, as the catalog grows (D132)", () => {
    const extras = Array.from({ length: 30 }, (_, n) => `ExtraButton${n}`);
    const grownIndex = {
      ...index,
      docs: {
        ...index.docs,
        components: {
          ...index.docs.components,
          extras: { ...Object.values(index.docs.components)[0], title: "ExtraButtons", members: extras },
        },
      },
      components: [
        ...index.components,
        ...extras.map((name) => ({
          ...index.components[0],
          name,
          // As long as a summary gets (220): 20 such hits outgrow the budget.
          description: "A <button> that does a button's work. ".repeat(8),
        })),
      ],
    } as typeof index;
    const results = createStore(grownIndex).search("button");
    expect(JSON.stringify(results).length).toBeLessThanOrEqual(6000);
    expect(results[0].id).toBe("component:Button");
  });

  it("returns an overview for an empty query", () => {
    const briefs = store.search("");
    expect(briefs.some((b) => b.kind === "component")).toBe(true);
    expect(briefs.some((b) => b.kind === "topic")).toBe(true);
    expect(briefs.some((b) => b.kind === "pattern")).toBe(true);
  });

  it("keeps the whole guidance surface in the overview, whatever the catalog size", () => {
    const briefs = store.search("");
    // The overview is a consumer agent's first call, and it is budget-capped.
    // Guidance must never be the thing that falls off the end: topics carry
    // rules that no keyword query re-derives, and `getting-started` carries
    // the five required CSS imports. Components are the affordable tail —
    // search("menu") finds Menu.
    expect(briefs.find((b) => b.id === "topic:*")!.summary).toContain("getting-started");
    // Not just getting-started: every topic and every pattern the index holds
    // must survive, however the budget is spent.
    expect(namesIn(briefs, "topic:*")).toEqual(expect.arrayContaining(Object.keys(index.topics)));
    expect(namesIn(briefs, "pattern:*")).toEqual(expect.arrayContaining(index.patterns.map((p) => p.id)));
    // And the overview is still worth calling: it names every component and
    // states the totals (D145), where it used to show 8 of 60.
    const components = briefs.find((b) => b.id === "component:*")!;
    expect(components.summary).toContain(`${index.components.length} components`);
    for (const c of index.components) expect(components.summary).toContain(c.name);
    const icons = briefs.find((b) => b.id === "icons:all")!;
    expect(icons.summary).toContain(`${index.icons.names.length} icons`);
  });

  it("says of every pattern in more than a word what it is (D145, D216)", () => {
    const { summary } = store.search("").find((b) => b.id === "pattern:*")!;
    for (const p of index.patterns) {
      const intro = summary.match(new RegExp(`(?:: |; )${p.id} \\(([^)]*)\\)`))?.[1] ?? "";
      expect(intro.split(" ").length, `${p.id}: ${intro}`).toBeGreaterThan(1);
    }
  });

  it("leaves the overview room for a year of new parts (D216)", () => {
    // The rows it replaced were 9 characters from the limit, so each release
    // had to shorten something. A new component costs its name here and a new
    // pattern a line of about 55 characters.
    expect(JSON.stringify(store.search("")).length).toBeLessThanOrEqual(5400);
  });

  it("names a way to every kind of page there is (D216)", () => {
    const kinds = new Set(store.search("").map((b) => b.kind));
    for (const kind of ["topic", "guide", "tokens", "token", "component", "icons", "pattern", "hook", "type", "utility", "upgrade"]) {
      expect(kinds.has(kind as never), kind).toBe(true);
    }
    const hooks = store.search("").find((b) => b.id === "hook:*")!;
    for (const h of index.hooks) expect(hooks.summary).toContain(h.name);
  });

  it("ranks the destructive-confirm pattern first for 'delete confirmation' (D47)", () => {
    const briefs = store.search("delete confirmation");
    expect(briefs[0].id).toBe("pattern:destructive-confirm");
  });

  it("has one row for each kind in the overview, and whole briefs in a keyword result (D100, D216)", () => {
    const overview = store.search("");
    expect(new Set(overview.map((b) => b.id)).size).toBe(overview.length);
    for (const row of overview) expect(Object.keys(row)).toEqual(["id", "kind", "title", "summary"]);
    expect(overview.filter((b) => b.kind === "pattern").map((b) => b.id)).toEqual(["pattern:*"]);
    expect(overview.filter((b) => b.kind === "topic").map((b) => b.id)).toEqual(["topic:*"]);

    expect(store.search("radius").find((b) => b.id === "topic:scales")).toHaveProperty("title", "scales");
    const hit = store.search("delete confirmation")[0];
    expect(hit).toMatchObject({ id: "pattern:destructive-confirm", title: "destructive-confirm" });
  });

  it("names every part, shortens what it says of patterns and stays in the budget as the catalog grows (D61, D216)", () => {
    // Growth shortens the words about each pattern, for all of them alike. It
    // never drops a name or the `blocked (gaps: …)` tail, which is the list
    // of what Psi lacks. The sizes are 31 real patterns and the synthetic
    // ones, with ids as long as real ones get
    // (scripts/measure-overview-envelope.ts sweeps further).
    let before = 41;
    for (const extra of [0, 3, 14, 30, 60]) {
      const grown = synthesizePatterns(extra);
      // No real pattern has a gap today.
      grown.patterns = grown.patterns.map((p, n) => (n % 7 === 3 ? { ...p, blocked: true, gaps: ["tree", "map"] } : p));
      const briefs = createStore(grown as typeof index).search("");
      expect(JSON.stringify(briefs).length, `${extra} more`).toBeLessThanOrEqual(6000);
      expect(namesIn(briefs, "topic:*")).toEqual(expect.arrayContaining(Object.keys(grown.topics)));
      expect(namesIn(briefs, "pattern:*")).toEqual(expect.arrayContaining(grown.patterns.map((p) => p.id)));
      for (const id of ["component:*", "icons:all"]) expect(briefs.some((b) => b.id === id)).toBe(true);

      const { summary } = briefs.find((b) => b.id === "pattern:*")!;
      for (const p of grown.patterns.filter((x) => x.blocked)) {
        const line = summary.split("; ").find((l) => l.replace(/^.*?:<name>: /, "").split(" ")[0] === p.id);
        expect(line, p.id).toContain(`blocked (gaps: ${p.gaps.join(", ")})`);
      }
      const longest = Math.max(0, ...[...summary.matchAll(/ \((?!gaps)([^)]*)\)/g)].map((m) => m[1].length));
      expect(longest).toBeLessThanOrEqual(before);
      before = longest;
    }
    expect(before, "the last size is past the budget, so its words are shorter").toBeLessThan(41);
  });

  it("finds an icon by its name and by what it shows (D145)", () => {
    expect(store.search("IconMoreHorizontal")[0].id).toBe("icon:IconMoreHorizontal");
    expect(store.search("more horizontal")[0].id).toBe("icon:IconMoreHorizontal");
    expect(store.search("ellipsis").some((b) => b.id === "icon:IconMoreHorizontal")).toBe(true);
    expect(store.search("delete").some((b) => b.id === "icon:IconTrash")).toBe(true);
  });

  it("finds a hook by name, first (D145)", () => {
    expect(store.search("useToast")[0].id).toBe("hook:useToast");
    expect(store.search("useFieldControl")[0].id).toBe("hook:useFieldControl");
  });

  it("finds the charts' data by its name and by what a column can be, in one brief that says so (D187)", () => {
    const [first] = store.search("TypedTable");
    expect(first).toMatchObject({ id: "type:TypedTable", kind: "type" });
    for (const word of ["label", "time", "money", "count", "rate", "percent", "second", "minute", "hour", "year"]) expect(first.summary).toContain(word);
    for (const q of ["column kinds grain", "currency"]) expect(store.search(q).some((b) => b.id === "type:TypedTable"), q).toBe(true);
    expect(store.search("").find((b) => b.kind === "type")?.summary).toContain("TypedTable");
  });

  it("finds a utility class by its name, with or without the dot, and by what it is for (D205)", () => {
    for (const q of ["psi-sr-only", ".psi-sr-only", "sr-only"]) {
      expect(store.search(q)[0], q).toMatchObject({ id: "utility:psi-sr-only", kind: "utility" });
    }
    for (const q of ["visually hidden", "visually hidden screen reader"]) {
      expect(store.search(q).slice(0, 3).map((b) => b.id), q).toContain("utility:psi-sr-only");
    }
    expect(store.search(".psi-gap-8")[0].id).toBe("utility:psi-gap-*");
    expect(store.search("struck")[0].id).toBe("utility:psi-struck");
    expect(store.search("...")).toEqual([]);
    // What had an answer keeps it.
    expect(store.search("link")[0].id).toBe("component:Link");
    expect(store.search("text")[0].id).toBe("component:Text");
    expect(store.search("").find((b) => b.kind === "utility")?.id).toBe("utility:*");
  });

  it("finds the guides about density for 'compact' (D205)", () => {
    for (const q of ["compact", "compact density"]) {
      const ids = store.search(q).map((b) => b.id);
      expect(ids, q).toContain("guide:sizes-and-variants");
      expect(ids, q).toContain("guide:remember-choices");
    }
  });

  it("does not list every icon for the word 'icon' beside another (D205)", () => {
    const icons = (q: string) => store.search(q).filter((b) => b.kind === "icon").map((b) => b.id);
    expect(icons("invoice icon")).toEqual([]);
    expect(store.search("invoice icon").some((b) => b.id === "icons:all")).toBe(true);
    // D239: it was the example of a word with no icon.
    expect(icons("payment icon")).toEqual(["icon:IconBanknote"]);
    expect(store.search("trash icon")[0].id).toBe("icon:IconTrash");
    expect(icons("trash icon")).toEqual(["icon:IconTrash"]);
    expect(store.search("icon button")[0].id).toBe("component:IconButton");
    expect(icons("icon").length).toBeGreaterThan(10);
  });

  it("says something about every topic (D205)", () => {
    for (const b of store.search("").filter((b) => b.kind === "topic")) expect(b.summary, b.id).not.toBe("Guidance topic");
  });

  it("finds guides and token pages by keyword", () => {
    expect(store.search("theming").some((b) => b.id === "guide:theming")).toBe(true);
    expect(store.search("typography").some((b) => b.id === "tokens:typography")).toBe(true);
  });

  it("finds how to tell that a theme file is out of date (D202)", () => {
    for (const query of ["theme out of date", "out-of-date theme", "is my theme out of date", "outdated theme", "theme missing tokens after upgrade", "check theme file"]) {
      expect(store.search(query)[0]?.id, query).toBe("guide:theming");
    }
    // Other questions with a theme in them, or one of the words alone, keep their answers.
    expect(store.search("theme upgrade notes")[0]?.id).toBe("upgrade:all");
    for (const query of ["themes", "date", "check", "check icon theme", "button missing theme color"]) {
      expect(store.search(query)[0]?.id, query).not.toBe("guide:theming");
    }
    for (const id of ["guide:theming", "topic:themes"]) expect(store.get(id)!.markdown).toContain("psi-theme check");
  });

  it("lists the guides and token pages in one index row each in the overview (D129)", () => {
    const overview = store.search("");
    const guides = overview.find((b) => b.id === "guide:*")!;
    const tokenPages = overview.find((b) => b.id === "tokens:*")!;
    for (const id of Object.keys(index.docs.guides)) expect(guides.summary).toContain(id);
    for (const slug of Object.keys(index.docs.tokenPages)) expect(tokenPages.summary).toContain(slug);
  });
});

describe("get", () => {
  it("returns a component's whole docs page", () => {
    const page = store.get("component:Button")!;
    expect(page).toMatchObject({ id: "component:Button", kind: "component", title: "Button" });
    expect(page.markdown).toBe(index.docs.components.button.markdown);
    expect(page.markdown).toContain("## Examples");
  });

  it("returns a chart's page, importing from psi-charts (D166)", () => {
    const page = store.get("component:LineChart")!;
    expect(page).toMatchObject({ id: "component:LineChart", kind: "component", title: "LineChart" });
    expect(page.markdown).toBe(index.docs.components["line-chart"].markdown);
    expect(page.markdown).toContain('import { LineChart } from "@handamade/psi-charts";');
  });

  it("refuses an index whose chart component is on no page (D166)", () => {
    const docs = structuredClone(index.docs);
    delete docs.components["line-chart"];
    expect(() => createStore({ ...index, docs })).toThrow(/export "LineChart" has no docs page/);
  });

  it("returns an icon's page, by id or bare name (D145)", () => {
    const page = store.get("icon:IconTrash")!;
    expect(page).toMatchObject({ id: "icon:IconTrash", kind: "icon", title: "IconTrash" });
    expect(page.markdown).toBe(index.docs.icons.byName.IconTrash);
    expect(page.markdown).toContain('import { IconTrash } from "@handamade/psi-react";');
    expect(store.get("IconTrash")!.id).toBe("icon:IconTrash");
    expect(store.get("icon:Button")).toBeNull();
  });

  it("returns the icons page as icons:all or icons (D145)", () => {
    for (const id of ["icons:all", "icons"]) {
      const page = store.get(id)!;
      expect(page).toMatchObject({ id: "icons:all", kind: "icons" });
      for (const name of index.icons.names) expect(page.markdown).toContain(name);
    }
  });

  it("returns the page a hook is documented on (D145)", () => {
    const page = store.get("hook:useToast")!;
    expect(page).toMatchObject({ id: "hook:useToast", kind: "hook", title: "useToast" });
    expect(page.markdown).toBe(index.docs.components.toast.markdown);
    expect(page.markdown).toContain("## useToast()");
    expect(store.get("useToast")!.id).toBe("hook:useToast");
    expect(store.get("useFieldControl")!.markdown).toContain("## useFieldControl()");
  });

  it("returns the charts' data types, by any of their names (D187)", () => {
    const page = store.get("type:TypedTable")!;
    expect(page).toMatchObject({ id: "type:TypedTable", kind: "type", title: "TypedTable" });
    expect(page.markdown).toContain('"label" \\| "time" \\| "money" \\| "count" \\| "rate" \\| "percent"');
    expect(page.markdown).toContain('"second" \\| "minute" \\| "hour"');
    for (const id of ["TypedTable", "typedtable", "Column", "ColumnKind", "type:Cell", "Row"]) expect(store.get(id)).toEqual(page);
    // An interface a hook takes leads to the hook.
    const format = store.get("hook:useFormat")!;
    expect(format.markdown).toContain('"money" \\| "count" \\| "rate" \\| "percent"');
    expect(format.markdown).toContain('"standard" \\| "compact" \\| "short"');
    for (const id of ["ValueFormat", "ValueKind", "NumberNotation", "TimeGrain", "PsiFormats", "formatValue", "parseTime"]) {
      expect(index.exports).toContain(id);
      expect(store.get(id), id).toEqual(format);
    }
    expect(store.suggest("TypedTabel")).toContain("type:TypedTable");
  });

  it("refuses an index whose exported hook is on no page (D145)", () => {
    const docs = structuredClone(index.docs);
    docs.components.toast.hooks = [];
    expect(() => createStore({ ...index, docs })).toThrow(/hook "useToast" is on no docs page/);
  });

  it("suggests icon ids for a misspelt one (D145)", () => {
    expect(store.suggest("IconTrsh")).toContain("icon:IconTrash");
  });

  it("returns a utility class's family, by any of its names (D205)", () => {
    const page = store.get("utility:psi-sr-only")!;
    expect(page).toMatchObject({ id: "utility:psi-sr-only", kind: "utility", title: "psi-sr-only" });
    expect(page.markdown).toContain("utilities.css");
    for (const id of ["psi-sr-only", ".psi-sr-only", "utility:.psi-sr-only"]) expect(store.get(id), id).toEqual(page);
    expect(store.get("psi-gap-8")!.id).toBe("utility:psi-gap-*");
    for (const id of ["utility:gap", "utility:psi-gap"]) expect(store.get(id)!.id, id).toBe("utility:psi-gap-*");
    expect(store.get("gap")).toBeNull();
    expect(store.get("utility:psi-gap-*")!.markdown).toContain("`psi-gap-8`");
    expect(store.suggest("psi-sr-onyl")[0]).toBe("utility:psi-sr-only");
  });

  it("lists a kind's ids for every id the overview shows with a star, and the other kinds (D205)", () => {
    for (const { id } of store.search("")) expect(store.get(id), id).not.toBeNull();
    const guides = store.get("guide:*")!;
    expect(guides).toMatchObject({ id: "guide:*", kind: "guide", title: "Guides" });
    for (const id of Object.keys(index.docs.guides)) expect(guides.markdown).toContain(`- \`guide:${id}\` — `);
    for (const kind of ["component", "tokens", "token", "pattern", "topic", "hook", "type", "utility"]) {
      const { markdown } = store.get(`${kind}:*`)!;
      const rows = markdown.split("\n").filter((l) => l.startsWith("- "));
      expect(rows.length, kind).toBeGreaterThan(0);
      for (const row of rows) {
        expect(row.length, row).toBeLessThan(250);
        expect(store.get(row.match(/`([^`]+)`/)![1]), row).not.toBeNull();
      }
    }
    expect(store.get("icon:*")).toEqual(store.get("icons:all"));
    expect(store.get("upgrade:*")).toEqual(store.get("upgrade:all"));
    expect(store.get("nope:*")).toBeNull();
    expect(store.get("constructor:*")).toBeNull();
  });

  it("suggests the kind that was asked for first, and an exact name of another kind (D205)", () => {
    expect(store.suggest("tokens:motio")[0]).toBe("tokens:motion");
    expect(store.suggest("topic:motio")[0]).toBe("topic:motion");
    expect(store.suggest("guide:motion")).toEqual(expect.arrayContaining(["topic:motion", "tokens:motion"]));
  });

  it("says on a component's page what happens to an attribute it does not list (D205)", () => {
    expect(store.get("Button")!.markdown).toMatch(/reaches its element too, such as `/);
    expect(store.get("Stat")!.markdown).toContain("does not reach the page");
  });

  it("answers as it always did for a token, a topic, a pattern and nothing at all", () => {
    expect(store.get("BGPRIMARY")!.id).toBe("token:bgPrimary");
    const token = store.get("token:bgPrimary")!.markdown;
    for (const theme of ["light", "dark", "acme", "ember"]) expect(token).toContain(`| ${theme} | oklch(`);
    expect(token).toContain("slot(canvas)");
    const started = store.get("topic:getting-started")!.markdown;
    for (const file of ["base.css", "components.css", "utilities.css", "@handamade/psi-react/styles"]) expect(started).toContain(file);
    const pattern = index.patterns.find((p) => p.id === "destructive-confirm")!;
    expect(pattern.parameters.length).toBeGreaterThan(0);
    for (const p of pattern.parameters) expect(store.get("pattern:destructive-confirm")!.markdown).toContain(p.ask);
    expect(store.get("nope:nothing")).toBeNull();
  });

  it("works on an index from before the utilities had words (D205)", () => {
    const old = index.topics.utilities as { families: object[] };
    const families = old.families.map((f) => ({ ...f, description: undefined }));
    const older = createStore({ ...index, topics: { ...index.topics, utilities: { ...old, families } } });
    expect(older.get("psi-gap-8")!.markdown).toContain("Sets gap.");
    const topics = { ...index.topics };
    delete topics.utilities;
    expect(createStore({ ...index, topics }).get("utility:*")).toBeNull();
  });

  it("returns the page that holds a member export", () => {
    const page = store.get("TableRow")!;
    expect(page.kind).toBe("component");
    expect(page.markdown).toBe(index.docs.components.table.markdown);
  });

  it("resolves bare names case-insensitively", () => {
    expect(store.get("button")?.id).toBe("component:Button");
  });

  it("returns a token page, a guide, a token, a pattern and a topic as markdown", () => {
    expect(store.get("tokens:color")?.markdown).toBe(index.docs.tokenPages.color.markdown);
    expect(store.get("guide:theming")?.markdown).toBe(index.docs.guides.theming.markdown);
    expect(store.get("token:bgPrimary")?.markdown).toContain("| ember | oklch(");
    expect(store.get("pattern:destructive-confirm")?.markdown).toMatch(/^# Pattern: destructive-confirm\n/);
    expect(store.get("topic:variants")?.markdown).toMatch(/^# Topic: variants\n/);
  });

  it("keeps today's meaning for a bare name that is both a topic and a token page", () => {
    // "motion" is a guidance topic and a token page. Bare names keep their
    // pre-D129 resolution order, so it stays the topic.
    expect(store.get("motion")?.kind).toBe("topic");
    expect(store.get("tokens:motion")?.kind).toBe("tokens");
  });

  it("does not resolve names inherited from Object.prototype", () => {
    expect(store.get("constructor")).toBeNull();
    expect(store.get("__proto__")).toBeNull();
    expect(store.get("guide:constructor")).toBeNull();
    expect(store.get("tokens:constructor")).toBeNull();
  });

  it("returns null for an unknown id, and suggests the three nearest", () => {
    expect(store.get("component:Buton")).toBeNull();
    expect(store.suggest("component:Buton")).toHaveLength(3);
    expect(store.suggest("component:Buton")[0]).toBe("component:Button");
  });

  it("suggest keeps every kind that shares a bare name", () => {
    expect(store.suggest("motio")).toContain("topic:motion");
  });

  it("filter-toolbar is now unblocked with a preset (D52)", () => {
    const brief = store.search("filter toolbar").find((b) => b.id === "pattern:filter-toolbar");
    expect(brief).toBeDefined();
    expect(brief!.summary).not.toContain("blocked");
    expect(store.get("pattern:filter-toolbar")!.markdown).toContain("<Toolbar");
  });
});

describe("upgrade notes (D183)", () => {
  const noted = () =>
    createStore({ ...index, upgrades: [{ version: "0.46.0", notes: ["`Tag`: one."] }, { version: "0.45.0", notes: null }] });

  it("serves them by the version the app has, and all of them for a bare name", () => {
    expect(noted().get("upgrade:0.45.0")).toMatchObject({ id: "upgrade:0.45.0", kind: "upgrade" });
    expect(noted().get("upgrade:0.45.0")!.markdown).toContain("- `Tag`: one.");
    expect(noted().get("upgrade:all")!.markdown).toContain("## 0.46.0");
    expect(noted().get("upgrade")).toEqual(noted().get("upgrade:all"));
  });

  it("knows every release in the changelogs, newest first", () => {
    const { version } = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
    expect(index.upgrades[0].version).toBe(version);
    expect(index.upgrades.at(-1)!.version).toBe("0.1.0");
  });

  it("is found by a search, and points a malformed version at all of them", () => {
    expect(store.search("upgrade").some((b) => b.id === "upgrade:all")).toBe(true);
    expect(store.get("upgrade:latest")).toBeNull();
    expect(store.suggest("upgrade:latest")).toEqual(["upgrade:all"]);
  });

  it("has a row in the overview, now that there is room (D216)", () => {
    expect(store.search("").find((b) => b.kind === "upgrade")?.id).toBe("upgrade:all");
  });
});

describe("a token by its CSS name (D216)", () => {
  const first = (query: string) => store.search(query)[0]?.id;

  it("finds every semantic token by the name CSS uses", () => {
    for (const t of index.tokens) {
      const css = `--psi-${t.name.replace(/([a-z0-9])([A-Z])/g, "$1-$2").toLowerCase()}`;
      expect(first(css), css).toBe(`token:${t.name}`);
      expect(store.get(css)?.id, css).toBe(`token:${t.name}`);
    }
  });

  it("finds it as it is pasted", () => {
    for (const query of ["var(--psi-bg-primary)", "background: var(--psi-bg-primary);", "var(--psi-bg-primary, #fff)", "--PSI-BG-PRIMARY", "bg-primary"]) {
      expect(first(query), query).toBe("token:bgPrimary");
    }
    for (const id of ["token:--psi-bg-primary", "var(--psi-bg-primary)", "bg-primary", "token:bg-primary"]) {
      expect(store.get(id)?.id, id).toBe("token:bgPrimary");
    }
  });

  it("lists a family for the start of a name", () => {
    const ids = store.search("--psi-fill-tint").map((b) => b.id);
    expect(ids.length).toBeGreaterThan(3);
    for (const id of ids) expect(id).toMatch(/^token:fillTint/);
  });

  it("finds the page that tells any other name", () => {
    expect(first("--psi-button-radius")).toBe("component:Button");
    expect(first("--psi-menu-max-height")).toBe("component:Menu");
    expect(first("--psi-nav-tree-item-bg-current")).toBe("component:NavTree");
    expect(first("--psi-space-16")).toBe("tokens:spacing");
    expect(first("--psi-text-12-16-regular-line")).toBe("tokens:typography");
    // The guide shows the 32 step only.
    expect(store.search("--psi-control-40-height").map((b) => b.id)).toContain("guide:own-controls");
    expect(store.get("--psi-button-radius")).toBeNull();
    expect(store.suggest("--psi-button-radius")[0]).toBe("component:Button");
  });

  it("says nothing of a name that is on no page, and leaves the utility classes alone", () => {
    expect(store.search("--psi-nope")).toEqual([]);
    expect(first("psi-sr-only")).toBe("utility:psi-sr-only");
    expect(store.get("psi-bg-primary")?.kind).not.toBe("token");
  });
});
