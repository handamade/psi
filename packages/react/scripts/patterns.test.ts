import { describe, expect, it } from "vitest";
import { mkdtempSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { attributesByComponent } from "./pattern-bindings.js";
import { loadPatterns } from "./patterns-loader.js";
import { parseLiteralUnion, renderPreset, validatePatterns } from "./patterns.js";
import type { ManifestComponent, Pattern } from "./patterns.js";

const button: ManifestComponent = {
  name: "Button",
  slots: [],
  props: [
    { name: "variant", type: '"accent" | "ghost" | "danger"', required: false, default: "neutral" },
    { name: "size", type: "24 | 32 | 40 | 48", required: false, default: 32 },
    { name: "disabled", type: "boolean", required: false, default: false },
  ],
};
const dialog: ManifestComponent = {
  name: "Dialog",
  slots: [
    { name: "title", accepts: { contracts: ["inline-content"] }, cardinality: "0..1", order: 1 },
    { name: "body", accepts: {}, cardinality: "0..*", order: 2 },
    { name: "footer", accepts: { components: ["Button"] }, cardinality: "1..*", order: 3 },
  ],
  props: [],
};
const tag: ManifestComponent = { name: "Tag", slots: [], props: [] };
const components = [button, dialog, tag];
const contracts = { "inline-content": ["Tag"] };

const base = (over: Partial<Pattern> | Record<string, unknown>): Pattern => ({
  id: "p", intent: "i", match: ["m"], parameters: [], content: {}, gaps: [], requires: [],
  compose: { component: "Button" }, ...over,
});

describe("parseLiteralUnion", () => {
  it("parses string and number unions, rejects non-literals", () => {
    expect(parseLiteralUnion('"a" | "b-c"')).toEqual(["a", "b-c"]);
    expect(parseLiteralUnion("24 | 32")).toEqual([24, 32]);
    expect(parseLiteralUnion("string")).toBeNull();
    expect(parseLiteralUnion('"a" | string')).toBeNull();
    expect(parseLiteralUnion("boolean")).toBeNull();
  });
});

describe("loadPatterns", () => {
  it("loads *.json sorted by filename and applies defaults", () => {
    const dir = mkdtempSync(join(tmpdir(), "patterns-"));
    writeFileSync(join(dir, "b.json"), JSON.stringify(base({ id: "b" })));
    writeFileSync(join(dir, "a.json"), JSON.stringify({ id: "a", intent: "i", match: ["m"], compose: { component: "X" } }));
    const ps = loadPatterns(dir);
    expect(ps.map((p) => p.id)).toEqual(["a", "b"]);
    expect(ps[0].parameters).toEqual([]);
    expect(ps[0].content).toEqual({});
    expect(ps[0].gaps).toEqual([]);
  });
  it("throws on a missing required field", () => {
    const dir = mkdtempSync(join(tmpdir(), "patterns-"));
    writeFileSync(join(dir, "x.json"), JSON.stringify({ id: "x", match: [], compose: { component: "B" } }));
    expect(() => loadPatterns(dir)).toThrow(/x\.json.*intent/);
  });
  it("ignores pattern.schema.json", () => {
    const dir = mkdtempSync(join(tmpdir(), "patterns-"));
    writeFileSync(join(dir, "pattern.schema.json"), "{}");
    writeFileSync(join(dir, "a.json"), JSON.stringify(base({ id: "a" })));
    expect(loadPatterns(dir)).toHaveLength(1);
  });
  it("loads state and inputs, defaulting both to []", () => {
    const dir = mkdtempSync(join(tmpdir(), "patterns-"));
    writeFileSync(join(dir, "a.json"), JSON.stringify(base({ id: "a" })));
    writeFileSync(
      join(dir, "b.json"),
      JSON.stringify(base({ id: "b", state: [{ key: "open", initial: false }], inputs: [{ key: "onClose", type: "() => void" }] })),
    );
    const [a, b] = loadPatterns(dir);
    expect(a.state).toEqual([]);
    expect(a.inputs).toEqual([]);
    expect(b.state).toEqual([{ key: "open", initial: false }]);
    expect(b.inputs).toEqual([{ key: "onClose", type: "() => void" }]);
  });
  it("throws on a mis-shaped state or input entry", () => {
    const write = (over: Record<string, unknown>) => {
      const dir = mkdtempSync(join(tmpdir(), "patterns-"));
      writeFileSync(join(dir, "x.json"), JSON.stringify({ ...base({ id: "x" }), ...over }));
      return () => loadPatterns(dir);
    };
    expect(write({ state: {} })).toThrow(/x\.json: "state" must be an array/);
    expect(write({ state: [{ initial: 1 }] })).toThrow(/x\.json: state\[0\]: missing\/invalid "key"/);
    expect(write({ state: [{ key: "a", initial: {} }] })).toThrow(/state\[0\]: "initial" must be a string, number, boolean, null or \[\]/);
    expect(write({ state: [{ key: "a", initial: [1] }] })).toThrow(/state\[0\]: "initial" must be/);
    expect(write({ state: [{ key: "a", initial: null }] })).toThrow(/state\[0\]: an "initial" of null or \[\] needs a "type"/);
    expect(write({ inputs: [{ key: "a" }] })).toThrow(/x\.json: inputs\[0\]: missing\/invalid "type"/);
    expect(write({ inputs: [{ key: "a", type: "boolean", story: [] }] })).toThrow(/inputs\[0\]: "story" must be a string, number or boolean/);
  });
});

describe("validatePatterns (one case per D48 error class)", () => {
  const ok = (p: Pattern) => validatePatterns([p], components, contracts);

  it("passes a clean pattern and reports gaps without throwing", () => {
    const blocked = base({ id: "blk", gaps: ["Toolbar"], compose: { component: "Toolbar" } });
    expect(ok(blocked).gaps).toEqual({ blk: ["Toolbar"] });
  });
  it("1: unknown component (not in manifest, not in gaps)", () => {
    expect(() => ok(base({ compose: { component: "Ghost" } }))).toThrow(/pattern "p".*unknown component "Ghost"/);
  });
  it("2: undeclared slot", () => {
    expect(() => ok(base({ compose: { component: "Dialog", slots: { header: [] } } }))).toThrow(/slot "header"/);
    expect(() => ok(base({ compose: { component: "Button", slots: { body: ["{content:t}"] }, }, content: { t: "x" } }))).not.toThrow(); // body always legal
  });
  it("3: prop outside literal union; booleans type-checked; non-union strings pass", () => {
    expect(() => ok(base({ compose: { component: "Button", props: { variant: "primary" } } }))).toThrow(/"primary".*variant/);
    expect(() => ok(base({ compose: { component: "Button", props: { size: 28 } } }))).toThrow(/28/);
    expect(() => ok(base({ compose: { component: "Button", props: { disabled: "yes" } } }))).toThrow(/disabled/);
    expect(() => ok(base({ compose: { component: "Button", props: { disabled: true, variant: "ghost" } } }))).not.toThrow();
  });
  it("4: slot fill violating the D45 contract (contract members allowed, others not)", () => {
    const fill = (c: string) => base({ compose: { component: "Dialog", slots: { title: [{ component: c }], footer: [{ component: "Button" }] } } });
    expect(() => ok(fill("Tag"))).not.toThrow();      // via inline-content contract
    expect(() => ok(fill("Button"))).toThrow(/title.*Button/); // Button not in title's accepts
  });
  it("5: cardinality", () => {
    expect(() => ok(base({ compose: { component: "Dialog" } }))).toThrow(/footer.*1\.\.\*/); // required slot empty
    const two = base({ compose: { component: "Dialog", slots: { title: ["{content:a}", "{content:b}"], footer: [{ component: "Button" }] }, content: { a: "x", b: "y" } } });
    expect(() => ok(two)).toThrow(/title.*0\.\.1/);
  });
  it("5b: unrecognized cardinality is a defensive throw, not silently accepted", () => {
    const weird: ManifestComponent = {
      name: "Weird",
      slots: [{ name: "body", accepts: {}, cardinality: "two", order: 1 }],
      props: [],
    };
    expect(() =>
      validatePatterns([base({ compose: { component: "Weird" } })], [...components, weird], contracts),
    ).toThrow(/slot "body".*unrecognized cardinality "two"/);
  });
  it("5c: an exact and a bounded count (D216)", () => {
    const pair = (cardinality: string, count: number) =>
      validatePatterns(
        [base({ compose: { component: "Pair", slots: { body: Array.from({ length: count }, () => ({ component: "Tag" })) } } })],
        [...components, { name: "Pair", slots: [{ name: "body", accepts: {}, cardinality }], props: [] }],
        contracts,
      );
    expect(() => pair("2..2", 2)).not.toThrow();
    for (const count of [1, 3]) expect(() => pair("2..2", count)).toThrow(`requires cardinality 2..2 but got ${count} entries`);
    expect(() => pair("2..4", 4)).not.toThrow();
    expect(() => pair("2..4", 5)).toThrow(/requires cardinality 2\.\.4/);
  });
  it("6: param referenced but undeclared, and declared but unreferenced", () => {
    expect(() => ok(base({ compose: { component: "Button", props: { size: "{param:size}" } } }))).toThrow(/param "size".*not declared/);
    expect(() => ok(base({ parameters: [{ key: "size", ask: "?", options: [32], default: 32 }] }))).toThrow(/param "size".*never referenced/);
  });
  it("7: options must be ⊆ the union of every fill site", () => {
    const p = (options: Array<string | number>) => base({
      compose: { component: "Button", props: { size: "{param:size}" } },
      parameters: [{ key: "size", ask: "?", options, default: options[0] }],
    });
    expect(() => ok(p([32, 40]))).not.toThrow();
    expect(() => ok(p([32, 28]))).toThrow(/28.*size/);
    const nonUnion = base({
      compose: { component: "Button", props: { disabled: "{param:d}" } },
      parameters: [{ key: "d", ask: "?", options: [1], default: 1 }],
    });
    expect(() => ok(nonUnion)).toThrow(/param "d".*not a literal-union prop/);
  });
  it("7b: {param:} is legal only in prop positions — throws in a slot text fill", () => {
    const inSlot = base({
      compose: { component: "Dialog", slots: { title: ["{param:x}"], footer: [{ component: "Button" }] } },
    });
    expect(() => ok(inSlot)).toThrow(/param "x" used outside a prop position/);
  });
  it("7c: {param:} is legal only in prop positions — throws in node content", () => {
    const inContent = base({ compose: { component: "Button", content: "{param:x}" } });
    expect(() => ok(inContent)).toThrow(/param "x" used outside a prop position/);
  });
  it("8: content key referenced but undeclared, and declared but unreferenced", () => {
    expect(() => ok(base({ compose: { component: "Button", content: "label" } }))).toThrow(/content "label".*not declared/);
    expect(() => ok(base({ content: { orphan: "x" } }))).toThrow(/content "orphan".*never referenced/);
  });

  it("9: fill text must be JSX-safe — the preset renders it into a text child", () => {
    const content = (v: string) => base({ compose: { component: "Button", content: "label" }, content: { label: v } });
    expect(() => ok(content("<verb the object>"))).toThrow(/content "label" contains "<"/);
    expect(() => ok(content("{{verb the object}}"))).toThrow(/content "label" contains "\{"/);
    expect(() => ok(content("[verb the object]"))).not.toThrow();
    // Literal (non-placeholder) slot fills are rendered verbatim too — including
    // a near-miss placeholder, which would otherwise reach the preset as text.
    const fill = (v: string) => base({ compose: { component: "Button", slots: { body: [v] } } });
    expect(() => ok(fill("<what is permanently lost>"))).toThrow(/slot text fill.*contains "<"/);
    expect(() => ok(fill("{content:Nope}"))).toThrow(/slot text fill.*contains "\{"/);
  });

  it("gap-node props still track {content:} placeholders (review fix: gap props were skipped entirely)", () => {
    const p = base({
      gaps: ["Toolbar"],
      compose: { component: "Toolbar", props: { x: "{content:ph}" } },
      content: { ph: "x" },
    });
    expect(() => ok(p)).not.toThrow();
  });

  it("gap-node {param:} prop sites are unconstrained — no union to check against", () => {
    const p = base({
      gaps: ["Toolbar"],
      compose: { component: "Toolbar", props: { size: "{param:s}" } },
      parameters: [{ key: "s", ask: "?", options: ["any", "options", "at all"], default: "any" }],
    });
    expect(() => ok(p)).not.toThrow();
  });

  it("10: a declared gap that now resolves in the manifest throws — the ledger must self-clear", () => {
    const p = base({ gaps: ["Tag"], compose: { component: "Button" } });
    expect(() => ok(p)).toThrow(/pattern "p".*gap "Tag" is no longer missing — remove it from gaps/);
  });
});

describe("an icon in a slot (D216)", () => {
  const nav: ManifestComponent = {
    name: "NavItem",
    slots: [
      { name: "icon", accepts: {}, cardinality: "0..1" },
      { name: "count", accepts: { components: ["Tag"] }, cardinality: "0..1" },
      { name: "body", accepts: {}, cardinality: "0..*" },
    ],
    props: [],
  };
  const withIcon = (icon: Record<string, unknown>, slot = "icon") =>
    base({ state: [{ key: "open", initial: false }], compose: { component: "NavItem", props: { "aria-expanded": "{state:open}" }, slots: { [slot]: [icon] } } });
  const check = (p: Pattern) => validatePatterns([p], [...components, nav], contracts, ["IconSettings"]);

  it("is a node named by the icon, rendered as the prop and imported", () => {
    const p = withIcon({ component: "IconSettings" });
    expect(check(p)).toEqual({ gaps: {} });
    const preset = renderPreset(p, [...components, nav])!;
    expect(preset).toContain("icon={<IconSettings />}");
    expect(preset).toContain('import { IconSettings, NavItem } from "@handamade/psi-react";');
  });

  it("clears a gap once the icon exists", () => {
    expect(() => check({ ...withIcon({ component: "IconSettings" }), gaps: ["IconSettings"] })).toThrow(/gap "IconSettings" is no longer missing/);
  });

  it("refuses a name that is no icon, anything on the icon, and a slot that takes other parts", () => {
    expect(() => check(withIcon({ component: "IconNope" }))).toThrow(/unknown component "IconNope"/);
    expect(() => check(withIcon({ component: "IconSettings", props: { size: 20 } }))).toThrow(/icon "IconSettings" takes no props, slots or content/);
    expect(() => check(withIcon({ component: "IconSettings" }, "count"))).toThrow(/slot "count" does not accept component "IconSettings"/);
  });
});

describe("real patterns/ + real dist/manifest.json (D62-D63)", () => {
  it("data-table and table-pagination are unblocked once Table and Pagination ship", () => {
    const root = join(import.meta.dirname, "..");
    const manifest = JSON.parse(readFileSync(join(root, "dist", "manifest.json"), "utf8")) as {
      components: ManifestComponent[];
    };
    const contracts = JSON.parse(readFileSync(join(root, "src", "contracts.json"), "utf8")) as Record<
      string,
      string[]
    >;
    const patterns = loadPatterns(join(root, "patterns"));
    const attributes = attributesByComponent(
      JSON.parse(readFileSync(join(root, "dist", "attributes.json"), "utf8")) as {
        sets: string[][];
        components: Record<string, number>;
      },
    );
    const icons = readdirSync(join(root, "src", "icons")).map((f) => f.replace(/\.tsx$/, ""));
    validatePatterns(patterns, manifest.components, contracts, icons, attributes);
    const builtPatterns = patterns.map((p) => ({
      id: p.id,
      gaps: p.gaps,
      blocked: p.gaps.length > 0,
      preset: p.gaps.length > 0 ? null : renderPreset(p, manifest.components),
    }));
    const byId = Object.fromEntries(builtPatterns.map((p) => [p.id, p]));
    expect(byId["data-table"].gaps).toEqual([]);
    expect(byId["data-table"].blocked).toBe(false);
    expect(byId["data-table"].preset).toContain("<Table");
    expect(byId["data-table"].preset).toContain("<TableHeaderCell");
    expect(byId["table-pagination"].gaps).toEqual([]);
    expect(byId["table-pagination"].blocked).toBe(false);
    expect(byId["table-pagination"].preset).toContain("<Pagination");
  });
});

describe("requires — declared affordances (D71)", () => {
  const icons = ["IconMoreHorizontal", "IconSearch"];

  it("defaults to an empty list when a pattern declares none", () => {
    const dir = mkdtempSync(join(tmpdir(), "patterns-"));
    writeFileSync(join(dir, "a.json"), JSON.stringify(base({ id: "a" })));
    expect(loadPatterns(dir)[0].requires).toEqual([]);
  });

  it("rejects a malformed entry at load time", () => {
    const dir = mkdtempSync(join(tmpdir(), "patterns-"));
    writeFileSync(
      join(dir, "a.json"),
      JSON.stringify({ ...base({ id: "a" }), requires: [{ content: "x", kind: "sparkle", name: "Y" }] }),
    );
    expect(() => loadPatterns(dir)).toThrow(/kind/);
  });

  it("rejects a requires entry naming a content key the pattern does not have", () => {
    const p = base({
      content: {},
      requires: [{ content: "trigger-icon", kind: "icon", name: "IconMoreHorizontal" }],
    });
    expect(() => validatePatterns([p], components, contracts, icons)).toThrow(/trigger-icon/);
  });

  // The whole point of D71: this is the shape that used to pass silently.
  it("reports an unresolved icon as a gap, which blocks the pattern", () => {
    const p = base({
      id: "row-actions",
      content: { "trigger-icon": "[icon]" },
      requires: [{ content: "trigger-icon", kind: "icon", name: "IconEllipsis" }],
    });
    const { gaps } = validatePatterns([p], components, contracts, icons);
    expect(gaps["row-actions"]).toEqual(["IconEllipsis"]);
  });

  it("reports an unresolved component as a gap", () => {
    const p = base({
      id: "detail-drawer",
      content: { body: "[key-value summary]" },
      requires: [{ content: "body", kind: "component", name: "DescriptionList" }],
    });
    const { gaps } = validatePatterns([p], components, contracts, icons);
    expect(gaps["detail-drawer"]).toEqual(["DescriptionList"]);
  });

  it("adds no gap once the affordance resolves", () => {
    const p = base({
      id: "row-actions",
      content: { "trigger-icon": "[icon]" },
      requires: [{ content: "trigger-icon", kind: "icon", name: "IconMoreHorizontal" }],
    });
    const { gaps } = validatePatterns([p], components, contracts, icons);
    expect(gaps["row-actions"]).toBeUndefined();
  });

  it("does not force removal when it resolves, unlike an authored gap", () => {
    // `gaps` throws once its entry appears in the manifest, so the backlog
    // self-clears. `requires` is the opposite: a resolved requirement is the
    // steady state and must stay declared, or the check stops guarding it.
    const p = base({
      requires: [{ content: "c", kind: "component", name: "Button" }],
      content: { c: "[something]" },
    });
    expect(() => validatePatterns([p], components, contracts, icons)).not.toThrow();
  });
});

describe("aria-* props (D73)", () => {
  it("accepts an aria attribute the manifest does not list", () => {
    // Every component spreads rest props onto a DOM element, so aria-* is
    // always valid; the manifest's silence was never a claim otherwise. Before
    // D73 this threw, which is why filter-toolbar shipped an unnamed Select.
    const p = base({ compose: { component: "Button", props: { "aria-label": "Close" } } });
    expect(() => validatePatterns([p], components, contracts)).not.toThrow();
  });

  it("resolves a content placeholder inside an aria attribute", () => {
    const p = base({
      compose: { component: "Button", props: { "aria-label": "{content:label}" } },
      content: { label: "Search transactions" },
    });
    expect(() => validatePatterns([p], components, contracts)).not.toThrow();
    expect(renderPreset(p, components)).toContain('aria-label="Search transactions"');
  });

  it("still rejects a genuinely unknown prop", () => {
    // The escape hatch is aria-* only — it must not become a hole through
    // which any invented prop passes.
    const p = base({ compose: { component: "Button", props: { ariaLabel: "Close" } } });
    expect(() => validatePatterns([p], components, contracts)).toThrow(/unknown prop/);
  });
});

describe("intrinsic option nodes (D127)", () => {
  const ok = (p: Pattern) => validatePatterns([p], components, contracts);
  const options = (over: object = {}) =>
    base({
      compose: {
        component: "Dialog",
        slots: {
          body: [{ component: "option", props: { value: "10" }, slots: { body: ["10"] }, ...over }],
          footer: [{ component: "Button" }],
        },
      },
    });

  it("accepts an option, which is no manifest component", () => {
    expect(() => ok(options())).not.toThrow();
  });

  it("accepts a span, for a label that is capped (D208)", () => {
    expect(() => ok(options({ component: "span", props: { style: { maxInlineSize: 160 } } }))).not.toThrow();
  });

  it("still rejects any other lowercase name", () => {
    expect(() => ok(base({ compose: { component: "div" } }))).toThrow(/unknown component "div"/);
  });

  it("gives an option only a body slot", () => {
    expect(() => ok(options({ slots: { label: ["10"] } }))).toThrow(/option.*takes only a body slot/);
  });

  it("still tracks a content placeholder in an option's props", () => {
    const p = options({ props: { value: "{content:size}" } });
    expect(() => ok({ ...p, content: { size: "10" } })).not.toThrow();
  });
});

describe("the data-table preset sorts and selects (D181)", () => {
  const root = join(import.meta.dirname, "..");
  const components = (JSON.parse(readFileSync(join(root, "dist", "manifest.json"), "utf8")) as { components: ManifestComponent[] }).components;
  const out = renderPreset(loadPatterns(join(root, "patterns")).find((p) => p.id === "data-table")!, components) ?? "";

  it("binds the sort and the selection it turns on to its own state", () => {
    for (const bound of ["sort={sort}", "onSortChange={setSort}", "selected={selected}", "onSelectionChange={setSelected}"]) expect(out).toContain(bound);
    expect(out).toContain('useState<{ key: string; direction: "asc" | "desc" } | null>(null)');
    expect(out).toContain("useState<ReadonlySet<string>>(new Set())");
  });
});

describe("the pagination presets render a pager and page sizes (D127)", () => {
  const root = join(import.meta.dirname, "..");
  const manifest = JSON.parse(readFileSync(join(root, "dist", "manifest.json"), "utf8")) as {
    components: ManifestComponent[];
  };
  const patterns = loadPatterns(join(root, "patterns"));
  const preset = (id: string) => renderPreset(patterns.find((p) => p.id === id)!, manifest.components) ?? "";

  it("table-pagination gives Pagination a page, a page count and a handler (D143)", () => {
    const out = preset("table-pagination");
    expect(out).toContain("useState(1)");
    expect(out).toMatch(/<Pagination\b[^>]*\bpage=\{page\}/);
    expect(out).toMatch(/<Pagination\b[^>]*\bpageCount=\{10\}/);
    expect(out).toMatch(/<Pagination\b[^>]*\bonPageChange=\{setPage\}/);
  });

  for (const id of ["table-pagination", "cursor-pagination"]) {
    it(`${id} gives its Select the page sizes`, () => {
      const out = preset(id);
      for (const n of [10, 50, 100]) expect(out).toContain(`<option value="${n}">${n}</option>`);
      expect(out).toContain("controlWidth={80}"); // D181: guidance's own step for a page-size Select
    });
  }

  it("table-pagination says where focus goes after a page change", () => {
    const intent = patterns.find((p) => p.id === "table-pagination")!.intent;
    expect(intent).toMatch(/focus/i);
    expect(intent).toMatch(/current page/i);
  });
});
