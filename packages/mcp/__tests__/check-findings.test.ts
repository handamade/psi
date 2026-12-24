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

  it.each(['aria-label="Delete" aria-hidden={false} role="img"', 'aria-label="Delete" aria-hidden="false"', 'aria-label="Delete" aria-hidden={h}', 'aria-label="Delete" {...p}', 'aria-label=""', ""])(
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
    expect(findings(IMPORT + stat("[{ a: 1 }]"))[0]).toContain("`data` on `Stat` is an array; it takes a `TypedTable`, an object with `columns` and `rows`.");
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

  it.each([
    ["a let", "let data = BAD;"],
    ["a name used twice", "const data = BAD;\nfunction f(data) { return data; }"],
    ["a name also destructured", "const data = BAD;\nconst g = () => { const { data } = useQuery(); };"],
    ["an object changed later", "const data = { columns: [] };\ndata.rows = load();"],
    ["a call", "const data = build(BAD);"],
    ["a loop of names", "const data = other;\nconst other = data;"],
  ])("skips %s, and says so", (_, declared) => {
    const code = `${IMPORT}${declared.replace("BAD", '{ columns: [{ key: "a", kind: "number" }], rows: [] }')}\nexport const A = () => ${stat("data")};`;
    expect(findings(code)).toEqual([]);
    expect(checkMarkdown(code, index)).toContain("a computed `data` on `Stat` at");
  });
});
