import { beforeAll, describe, expect, it } from "vitest";

import { checkMarkdown, type CheckIndex } from "../src/check/index.js";
import type { PsiIndex } from "../src/types.js";
import { loadTestIndex } from "./test-index.js";

let index: PsiIndex;
beforeAll(async () => {
  index = await loadTestIndex();
});
const findings = (code: string, from: CheckIndex = index) =>
  checkMarkdown(code, from).split("\n").filter((l) => /^- `\d+:\d+` \*\*/.test(l));

describe("check: attributes a component drops (D205)", () => {
  const TABS = (attrs: string) => `<TabList aria-label="Views" ${attrs}><Tab value="a">A</Tab></TabList>`;

  it("flags data-* and aria-* on a component that passes nothing on", () => {
    expect(findings(TABS('data-test="t"'))).toEqual([
      "- `1:29` **unknown-prop** `TabList` does not pass `data-test` on, so it is lost.",
    ]);
    expect(findings(TABS('aria-describedby="d"'))[0]).toContain("does not pass `aria-describedby` on");
    expect(findings('<TabList aria-labell="Views"><Tab value="a">A</Tab></TabList>').join("\n")).toContain("did you mean `aria-label`?");
  });

  it("says nothing about its own aria-* props, or a component that passes them on", () => {
    expect(findings(TABS(""))).toEqual([]);
    expect(findings('<Button data-test="t" aria-describedby="d">Save</Button>')).toEqual([]);
    // Menu's type promises nothing, but its code spreads the rest.
    expect(findings('<Menu open={o} onClose={c} trigger={<Button>More</Button>} data-test="t">x</Menu>')).toEqual([]);
  });

  it("says nothing with an index that does not know", () => {
    const older = { ...index, components: index.components.map((c) => ({ ...c, forwardsRest: undefined })) };
    expect(findings(TABS('data-test="t"'), older)).toEqual([]);
  });
});

describe("check: a hidden icon with a name (D205)", () => {
  it.each(['aria-label="Delete"', 'aria-labelledby="t"', "aria-label={label}", 'aria-label="Delete" aria-hidden', 'aria-label="Delete" aria-hidden="true"'])(
    "flags <IconTrash %s />",
    (attrs) => {
      const found = findings(`<IconTrash ${attrs} />`);
      expect(found).toHaveLength(1);
      expect(found[0]).toMatch(/`1:12` \*\*accessible-name\*\* `IconTrash` is `aria-hidden`, so its `aria-label(ledby)?` is never read/);
      expect(found[0]).toContain('`aria-hidden={false}` and `role="img"`');
    },
  );

  it.each(['aria-label="Delete" aria-hidden={false} role="img"', 'aria-label="Delete" aria-hidden="false"', 'aria-label="Delete" aria-hidden={h}', 'aria-label="Delete" {...p}', 'aria-label=""', "aria-label={undefined}", "aria-label={null}", ""])(
    "leaves <IconTrash %s /> alone",
    (attrs) => {
      expect(findings(`<IconTrash ${attrs} />`)).toEqual([]);
    },
  );
});

describe("check: the other Psi package (D205)", () => {
  it("names the package to import from, and still checks the element", () => {
    const found = findings('import { Stat } from "@handamade/psi-react";\n<Stat data={d} label="Spent" field="a" goodDirection="sideways" />');
    expect(found).toHaveLength(2);
    expect(found[0]).toContain("`Stat` is not exported by @handamade/psi-react: import it from @handamade/psi-charts.");
    expect(found[1]).toContain("**invalid-value** `goodDirection` on `Stat`");
    expect(findings('import { Button } from "@handamade/psi-charts";\n')[0]).toContain("import it from @handamade/psi-react.");
  });

  it("looks for a misspelt name in both packages, its own first", () => {
    expect(findings('import { Barchart } from "@handamade/psi-react";\n')[0]).toContain("did you mean `BarChart` from @handamade/psi-charts?");
    expect(findings('import { Buton } from "@handamade/psi-react";\n')[0]).toContain("did you mean `Button`?");
  });

  it("works with an index that knows one package", () => {
    const older = { ...index, packages: undefined, types: undefined };
    expect(findings('import { Buton } from "@handamade/psi-react";\n', older)[0]).toContain("did you mean `Button`?");
    expect(findings('import { Stat } from "@handamade/psi-charts";\n<Stat data={{ foo: 1 }} />', older)).toEqual([]);
  });
});

describe("check: a name that may be the file's own (D205)", () => {
  const TAB = '<Tab data-x="1" foo />';

  it.each([
    ["a parameter", `import { Tab } from "@handamade/psi-react";\nfunction F({ Tab }) { return ${TAB}; }`],
    ["an inner const", `import { Tab } from "@handamade/psi-react";\nfunction F() { const Tab = Other; return ${TAB}; }`],
    ["a parameter, with no import", `const F = ({ Tab }) => ${TAB};`],
    ["a part of the app's own object", `const { Tab } = Mine;\nconst F = () => ${TAB};`],
  ])("leaves %s alone", (_, code) => {
    expect(findings(code)).toEqual([]);
    expect(checkMarkdown(code, index)).toContain("Tab (defined in this file)");
  });

  it("is not misled by a type with a component's name", () => {
    for (const type of ["interface Tab { id: string }", "type Tab = { id: string };"]) {
      expect(findings(`${type}\nconst F = () => ${TAB};`).length, type).toBeGreaterThan(1);
    }
  });

  it("still checks a name bound once, by its import", () => {
    expect(findings(`import { Tab } from "@handamade/psi-react";\nconst F = () => ${TAB};`).length).toBeGreaterThan(1);
  });
});

describe("check: a chart's data (D205)", () => {
  const IMPORT = 'import { Stat, type TypedTable } from "@handamade/psi-charts";\n';
  const stat = (data: string) => `<Stat label="Spent" field="a" data={${data}} />`;
  const good = '{ columns: [{ key: "a", kind: "money", currency: "GBP" }], rows: [{ a: 1, extra: 2 }] }';

  it("passes correct data, however it is written", () => {
    expect(findings(IMPORT + stat(good))).toEqual([]);
    expect(findings(`${IMPORT}const data: TypedTable = ${good};\nexport const A = () => ${stat("data")};`)).toEqual([]);
    expect(findings(IMPORT + stat("{ ...base }"))).toEqual([]);
    expect(findings(IMPORT + stat("{ columns: [...base, { ...c }], rows }"))).toEqual([]);
  });

  it("flags a value no column takes, and lists those it does", () => {
    const [found] = findings(IMPORT + stat('{ columns: [{ key: "a", kind: "number" }], rows: [] }'));
    expect(found).toMatch(/\*\*invalid-value\*\* `kind` in a `Column` is "number"; it takes .*"money"/);
  });

  it("flags an invented field, and a missing one", () => {
    const found = findings(IMPORT + stat('{ columns: [{ key: "a", kind: "money", label: "Spent" }], rowz: [] }')).join("\n");
    expect(found).toContain("**unknown-field** `Column` has no field `label`. It takes `key`, `kind`");
    expect(found).toContain("**unknown-field** `TypedTable` has no field `rowz`; did you mean `rows`?");
    expect(found).toContain("**missing-required** A `TypedTable` needs `rows`.");
    expect(findings(IMPORT + stat("{ columns: [{}], rows: [] }")).join("\n")).toMatch(/A `Column` needs `(key|kind)`/);
  });

  it("flags a bare array of rows", () => {
    expect(findings(IMPORT + stat("[{ a: 1 }]"))[0]).toContain("`data` on `Stat` is an array; it takes an object with `columns` and `rows`.");
  });

  it("reads a const, once for two charts, and sees through as and satisfies", () => {
    const bad = '{ columns: [{ key: "a", kind: "number", note: 1 }], rows: [] }';
    const use = `\nexport const A = () => <>${stat("data")}${stat("data")}</>;`;
    const rules = (declared: string) => findings(IMPORT + declared + use).map((l) => l.match(/\*\*(.+?)\*\*/)![1]);
    expect(rules(`const data: TypedTable = ${bad};`)).toEqual(["invalid-value", "unknown-field"]);
    expect(rules(`const data = ${bad} satisfies TypedTable;`)).toEqual(["invalid-value", "unknown-field"]);
    expect(rules(`const data = ${bad} as const satisfies TypedTable;`)).toEqual(["invalid-value", "unknown-field"]);
    // TypeScript lets these carry a field of the app's own.
    expect(rules(`const data = ${bad};`)).toEqual(["invalid-value"]);
    expect(rules(`const data = ${bad} as TypedTable;`)).toEqual(["invalid-value"]);
  });

  it("leaves a const's parts alone when they are changed elsewhere", () => {
    const code = (after: string) => `${IMPORT}const columns = [{ key: "a" }];\n${after}\nexport const A = () => ${stat("{ columns, rows: [] }")};`;
    expect(findings(code(""))[0]).toContain("A `Column` needs `kind`.");
    expect(findings(code('columns.forEach((c) => { c.kind = "count"; });'))).toEqual([]);
    // Reached through what holds it.
    expect(findings(code('const all = { columns };\nall.columns[0].kind = "count";'))).toEqual([]);
    // A key or a property with the same name is no use of it.
    expect(findings(code("const other = { columns: 1 };\nlog(table.columns);"))).toHaveLength(1);
  });

  it("allows a field of the app's own wherever TypeScript does", () => {
    const own = '{ columns: [{ key: "a", kind: "money", note: 1 }], rows: [], note: 1 }';
    const at = (declared: string, data: string) => findings(`${IMPORT}${declared}\nexport const A = () => ${stat(data)};`);
    expect(at(`const data = ${own};`, "data satisfies TypedTable")).toEqual([]);
    expect(at(`const data = ${own};\nconst d2 = data satisfies TypedTable;`, "d2")).toEqual([]);
    expect(at("", `${own} as Mine satisfies TypedTable`)).toEqual([]);
    expect(at("", `(${own} satisfies TypedTable) as Mine`)).toHaveLength(2);
    // The app's own type with Psi's name.
    const elsewhere = 'import { Stat } from "@handamade/psi-charts";\n';
    const typed = `const data: TypedTable = ${own};\nexport const A = () => ${stat("data")};`;
    expect(findings(`${elsewhere}import type { TypedTable } from "./types";\n${typed}`)).toEqual([]);
    expect(findings(`${elsewhere}interface TypedTable extends Table { note: number }\n${typed}`)).toEqual([]);
    expect(findings(`${elsewhere}type TypedTable = Table & { note: number };\n${typed}`)).toEqual([]);
    for (const type of ["class TypedTable { note = 1 }", "import TypedTable = Mine.Table;", "enum TypedTable { A }"]) {
      expect(findings(`${elsewhere}${type}\n${typed}`), type).toEqual([]);
    }
    expect(findings(IMPORT + typed)).toHaveLength(2);
  });

  it("names a value that can be no table", () => {
    expect(findings(IMPORT + stat("null"))[0]).toContain("`data` on `Stat` is null; it takes an object with `columns` and `rows`.");
    expect(findings(IMPORT + stat('{ columns: "a", rows: [] }'))[0]).toContain('`columns` in a `TypedTable` is "a"; it takes an array of `Column` objects.');
    expect(findings(IMPORT + stat("{ columns: [[]], rows: [] }"))[0]).toContain("A `Column` is an array; it takes an object with `key` and `kind`.");
    expect(findings(IMPORT + stat("undefined"))).toEqual([]);
    // Cast through any or unknown, it is the author's word.
    for (const data of ["null as any", "[] as unknown as TypedTable", '{ columns: [{ key: "a", kind: "bar" as any }], rows: [] }']) {
      expect(findings(IMPORT + stat(data)), data).toEqual([]);
    }
  });

  it.each([
    ["a let", "let data = BAD;"],
    ["a name used twice", "const data = BAD;\nfunction f(data) { return data; }"],
    ["a name also destructured", "const data = BAD;\nconst g = () => { const { data } = useQuery(); };"],
    ["an object changed later", "const data = { columns: [] };\ndata.rows = load();"],
    ["one changed behind a cast", "const data = { columns: [] };\n(data as any).rows = [];"],
    ["one changed behind a !", "const data = { columns: [] };\ndata!.rows = [];"],
    ["one a function was given", "const data = { columns: [] };\nObject.assign(data, { rows });"],
    ["one changed by its other name", "const data = { columns: [] };\nconst d = data;\nd.rows = [];"],
    ["one changed by a pattern", "const data = { columns: [] };\n({ rows: data.rows } = load());"],
    ["one changed by a loop", "const data = { columns: [] };\nfor (data.rows of all) break;"],
    ["one kept in a let", "const data = { columns: [] };\nlet d = [data];\nd[0].rows = [];"],
    ["one returned", "const data = { columns: [] };\nconst get = () => data;"],
    ["a call", "const data = build(BAD);"],
    ["a loop of names", "const data = other;\nconst other = data;"],
  ])("skips %s, and says so", (_, declared) => {
    const code = `${IMPORT}${declared.replace("BAD", '{ columns: [{ key: "a", kind: "number" }], rows: [] }')}\nexport const A = () => ${stat("data")};`;
    expect(findings(code)).toEqual([]);
    expect(checkMarkdown(code, index)).toContain("a computed `data` on `Stat` at");
  });
});
