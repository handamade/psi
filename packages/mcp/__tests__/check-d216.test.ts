import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";

import { COLUMN_PROPS } from "../src/check/data.js";
import { checkMarkdown, type CheckIndex } from "../src/check/index.js";
import type { PsiIndex } from "../src/types.js";
import { loadTestIndex } from "./test-index.js";

let index: PsiIndex;
beforeAll(async () => {
  index = await loadTestIndex();
});
const findings = (code: string, from: CheckIndex = index) =>
  checkMarkdown(code, from).split("\n").filter((l) => /^- `\d+:\d+` \*\*/.test(l));

describe("check: a prop that names a column (D216)", () => {
  const IMPORT = 'import { BarChart, CandlestickChart, ChartTable, LineChart, Sparkline, Stat, type TypedTable } from "@handamade/psi-charts";\n';
  const COLUMNS = '[{ key: "month", kind: "time" }, { key: "spent", kind: "count" }, { key: "saved", kind: "count" }]';
  const DATA = `{ columns: ${COLUMNS}, rows: [] }`;
  const line = (attrs: string, data = DATA) => `<LineChart label="Spent" data={${data}} ${attrs} />`;

  it("knows every chart prop that names a column", () => {
    const described = index.components
      .filter((c) => c.package === "@handamade/psi-charts")
      .flatMap((c) => c.props)
      // A string, or a list of them, whose description speaks of a column.
      .filter((p) => /^string(\[\])?$/.test(p.type) && /\bcolumns?\b/i.test(p.description))
      .map((p) => p.name);
    expect([...new Set(described)].sort()).toEqual([...COLUMN_PROPS].sort());
  });

  it("flags x, series, other, compare, field, y, keys and a candle's prices", () => {
    const found = findings(IMPORT + line('x="mont" series={["spent", "savd"]}'));
    expect(found).toHaveLength(2);
    expect(found[0]).toContain("**unknown-column** `x` on `LineChart` names `mont`, which is no column of its data; did you mean `month`?");
    expect(found[1]).toContain("`series` on `LineChart` names `savd`, which is no column of its data; did you mean `saved`?");
    expect(findings(IMPORT + line('x="month" series={["spent"]} compare="before"'))[0]).toContain("Its columns are `month`, `spent`, `saved`.");
    expect(findings(IMPORT + line('x="month" series={["spent"]} other="rest"'))).toHaveLength(1);
    expect(findings(`${IMPORT}<Stat label="Spent" data={${DATA}} field="total" />`)).toHaveLength(1);
    expect(findings(`${IMPORT}<Sparkline label="Spent" data={${DATA}} x="month" y="total" />`)).toHaveLength(1);
    expect(findings(`${IMPORT}<ChartTable label="Spent" data={${DATA}} keys={["month", "total"]} />`)).toHaveLength(1);
    expect(findings(`${IMPORT}<CandlestickChart label="Price" data={${DATA}} x="month" open="spent" high="spent" low="spent" close="last" />`)).toHaveLength(1);
  });

  it("passes names that are columns, however the data and the names are written", () => {
    const good = 'x="month" series={["spent", "saved"]}';
    const use = (data: string, attrs = good) => `export const A = () => ${line(attrs, data)};`;
    expect(findings(IMPORT + line(good))).toEqual([]);
    for (const code of [
      `const data: TypedTable = ${DATA};\n${use("data")}`,
      `const columns = ${COLUMNS};\n${use("{ columns, rows: [] }")}`,
      `const X = "month";\nconst S = ["spent", "saved"];\n${use(DATA, "x={X} series={S}")}`,
    ]) {
      expect(findings(IMPORT + code), code).toEqual([]);
      // The same code with another key in the data is flagged: it was read.
      expect(findings(IMPORT + code.replace('key: "saved"', 'key: "kept"')), code).toHaveLength(1);
    }
  });

  it.each([
    ["data it cannot read", line('x="a" series={["b"]}', "data")],
    ["data from a call", `const data = build();\nexport const A = () => ${line('x="a" series={["b"]}', "data")};`],
    ["data that is changed", `const data = ${DATA};\ndata.columns.push(c);\nexport const A = () => ${line('x="a" series={["b"]}', "data")};`],
    ["a spread in the data", line('x="a" series={["b"]}', `{ ...base, rows: [] }`)],
    ["a spread after the columns", line('x="a" series={["b"]}', `{ columns: ${COLUMNS}, ...base }`)],
    ["a spread among the columns", line('x="a" series={["b"]}', `{ columns: [...base, { key: "month", kind: "time" }], rows: [] }`)],
    ["a spread in a column", line('x="a" series={["b"]}', `{ columns: [{ ...base }], rows: [] }`)],
    ["a computed key", line('x="a" series={["b"]}', `{ columns: [{ key: KEYS.a, kind: "time" }], rows: [] }`)],
    ["columns from a map", line('x="a" series={["b"]}', "{ columns: keys.map(toColumn), rows: [] }")],
    ["no columns yet", line('x="a" series={["b"]}', "{ columns: [], rows: [] }")],
    ["data cast to any", line('x="a" series={["b"]}', `${DATA} as any`)],
    ["a spread on the chart", line('x="a" series={["b"]} {...rest}')],
    ["names it cannot read", line("x={x} series={[...more, name]}")],
    ["names from a call", line('x="month" series={keys()}')],
  ])("says nothing about %s", (_, code) => {
    expect(findings(IMPORT + code).filter((l) => l.includes("unknown-column"))).toEqual([]);
  });

  it("does not take another component's x or field for a column", () => {
    expect(findings('<PointTooltip open x={1} y={2}>1</PointTooltip>').filter((l) => l.includes("unknown-column"))).toEqual([]);
  });

  it("says nothing with an older index, which has no types", () => {
    expect(findings(IMPORT + line('x="a" series={["b"]}'), { ...index, types: undefined })).toEqual([]);
  });

  it("reads shared columns once, however many charts use them", () => {
    const columns = `const columns=[${'{key:"a",kind:"count"},'.repeat(400)}];`;
    const start = performance.now();
    findings(`${columns}<>${'<Stat data={{columns,rows}} field="b" label="B"/>'.repeat(150)}</>`);
    expect(performance.now() - start).toBeLessThan(1_500);
  });
});

describe("check: imports, then elements with no wrapper (D216)", () => {
  const IMPORT = 'import { Button } from "@handamade/psi-react";\n';

  it("reads them, at their own positions", () => {
    const found = findings(`${IMPORT}\n<Button>A</Button>\n<Button size="md">B</Button>`);
    expect(found).toHaveLength(1);
    expect(found[0]).toContain("`4:9` **invalid-value**");
    // On the line where the fragment was put.
    expect(findings(`${IMPORT}  <Button size="md">A</Button>\n<Button>B</Button>`)[0]).toContain("`2:11` **invalid-value**");
    expect(findings('import { Button } from "@handamade/psi-react"; <Button size="md">A</Button><Button>B</Button>')[0]).toContain("`1:56` **invalid-value**");
  });

  it("keeps a finding in the import at its own place", () => {
    const found = findings('import { Buton, Button } from "@handamade/psi-react"; <Button>A</Button><Button>B</Button>');
    expect(found).toHaveLength(1);
    expect(found[0]).toContain("`1:10` **unknown-export**");
  });

  it("knows the imports: another library's component is left alone", () => {
    const md = checkMarkdown(`${IMPORT}import { Card } from "./card";\n\n<Button>A</Button>\n<Card tone="loud" />`, index);
    expect(md).toContain("No problems found.");
    expect(md).toContain("Not checked: Card");
  });

  it("reads other statements before them, with or without a semicolon, and a comment", () => {
    for (const before of ['const size = "md";\n', "const size = 32\n", "// Two buttons\n", "/* Two\n<Button size=1> */\n", "function f() {\n  return (\n<b>x</b>\n  );\n}\n"]) {
      expect(findings(`${IMPORT}${before}<Button>A</Button>\n<Button size="md">B</Button>`), before).toHaveLength(1);
    }
    // A const from before the elements is read.
    expect(
      findings(
        'import { Stat } from "@handamade/psi-charts"\nconst data = { columns: [{ key: "a", kind: "count" }], rows: [] }\n<Stat label="A" data={data} field="a" />\n<Stat label="B" data={data} field="b" />',
      ),
    ).toHaveLength(1);
  });

  it.each([
    `${IMPORT}<Button>A</Button>\nlet y = ;\n<Button>B</Button>`,
    `${IMPORT}let y = ;\n<Button>A</Button>\n<Button>B</Button>`,
    `${IMPORT}<Button>A</Button>\n<Button>B</Button`,
    `${IMPORT}<Button>A</Button>\n<Button>B</Button>\nfoo bar;`,
    'import { Button from "@handamade/psi-react";\n<Button>A</Button>\n<Button>B</Button>',
  ])("still reports the syntax error in %j", (code) => {
    const found = findings(code);
    expect(found).toHaveLength(1);
    expect(found[0]).toContain("**parse**");
  });

  it("gives up in time on many lines that could be the start", () => {
    const start = performance.now();
    findings(`${IMPORT}(\n${"<a>\n".repeat(4_000)}>`);
    expect(performance.now() - start).toBeLessThan(2_000);
  });
});

describe("check: words between elements (D216)", () => {
  it.each([
    "For the quiet one, use this;",
    "or (the quiet one);",
    "It's 24px high, not 32;",
    "Return to the first one: it is the default;",
    "Für die ruhige Variante – so;",
    "One sentence;\nand another one;",
  ])("reads the line %j", (words) => {
    const code = `<Button>A</Button>\n${words}\n<Button size="md">B</Button>`;
    for (const end of ["", ";"]) {
      const found = findings(code + end);
      expect(found, words).toHaveLength(1);
      expect(found[0]).toContain("**invalid-value**");
    }
  });

  it.each(["let y = ;", "const x y;", "foo(bar;", "return x y;", "a[1;", "x += ;", "import x y;"])("reports the syntax error in %j", (line) => {
    for (const end of ["", ";"]) {
      const found = findings(`<Button>A</Button>\n${line}\n<Button>B</Button>${end}`);
      expect(found, line + end).toHaveLength(1);
      expect(found[0]).toContain("**parse**");
    }
  });
});

describe("check: how many a slot takes (D216)", () => {
  const split = (panes: number) =>
    `<Split orientation="horizontal" label="Resize">${'<SplitPane label="P">p</SplitPane>'.repeat(panes)}</Split>`;

  it("takes two panes in a Split, not one or three", () => {
    expect(findings(split(2))).toEqual([]);
    for (const n of [1, 3]) {
      expect(findings(split(n)), String(n)).toEqual([`- \`1:1\` **slot** \`Split\`'s children need exactly 2; got ${n}.`]);
    }
    expect(findings(split(0))).toHaveLength(1);
  });

  it("does not count panes it cannot see", () => {
    expect(findings('<Split orientation="horizontal" label="R"><SplitPane label="A">a</SplitPane>{open && <SplitPane label="B">b</SplitPane>}</Split>')).toEqual([]);
    expect(findings('<Split orientation="horizontal" label="R" {...rest}><SplitPane label="A">a</SplitPane></Split>')).toEqual([]);
  });

  it("reads any least and most, and sets no limit for what it cannot read", () => {
    const withBody = (cardinality: string): CheckIndex => ({
      ...index,
      components: index.components.map((c) => (c.name === "Split" ? { ...c, slots: c.slots.map((s) => ({ ...s, cardinality })) } : c)),
    });
    expect(findings(split(1), withBody("2..3"))[0]).toContain("need at least 2 children; got 1.");
    expect(findings(split(3), withBody("2..3"))).toEqual([]);
    expect(findings(split(4), withBody("2..3"))[0]).toContain("take at most 3; got 4.");
    expect(findings(split(9), withBody("2..*"))).toEqual([]);
    expect(findings(split(9), withBody("some"))).toEqual([]);
  });

  it("says so in the manifest", () => {
    const manifest = JSON.parse(readFileSync(new URL("../../react/dist/manifest.json", import.meta.url), "utf8"));
    expect(manifest.components.find((c: { name: string }) => c.name === "Split").slots[0].cardinality).toBe("2..2");
  });
});

describe("check: what the review of D216 found", () => {
  const psi = 'import { Button, Split, SplitPane } from "@handamade/psi-react";\n';
  const charts = 'import { Button } from "@handamade/psi-react";\nimport { LineChart, Stat } from "@handamade/psi-charts";\n';
  const data = 'const data = { columns: [{ key: "month", kind: "time" }, { key: "a", kind: "count" }], rows: [] }\n';

  it("does not count a space between panes as a pane", () => {
    const pane = '<SplitPane label="a">p</SplitPane>';
    for (const space of ['{" "}', '{""}', "{` `}", '{" "}\n  ']) {
      expect(findings(`${psi}<Split orientation="horizontal" label="R">${pane}${space}${pane}</Split>`), space).toEqual([]);
    }
    expect(findings(`${psi}<Split orientation="horizontal" label="R">${pane}{"and"}${pane}</Split>`)[0]).toContain("got 3");
  });

  it("reads a statement between elements as one, with or without a semicolon", () => {
    const chart = '<LineChart label="s" data={data} x="month" series={["b"]} />';
    for (const change of ["data.columns.push(x)", "data.columns = other", "data.columns.push(x);"]) {
      const lines = findings(`${charts}${data}<Button>go</Button>\n${change}\n${chart}`);
      expect(lines.filter((l) => l.includes("unknown-column")), change).toEqual([]);
    }
    expect(findings(`${charts}${data}<Button>go</Button>\n${chart}`)[0]).toContain("**unknown-column**");
  });

  it("reads an empty compare or other as none", () => {
    const stat = (prop: string) => `${charts}${data}<Stat label="s" data={data} field="a" ${prop} />`;
    expect(findings(stat('compare=""')).filter((l) => l.includes("unknown-column"))).toEqual([]);
    expect(findings(stat('compare="b"'))[0]).toContain("**unknown-column**");
  });

  it("finds the elements after a long component, and before a last comment", () => {
    const helper = `function Help() {\n  return (\n    <div>\n${"      <p>one</p>\n".repeat(30)}    </div>\n  );\n}\n`;
    const pair = '<Button size="md">A</Button>\n<Button>B</Button>';
    const line = (psi + helper).split("\n").length;
    expect(findings(`${psi}${helper}${pair}`)).toEqual([expect.stringContaining(`\`${line}:9\` **invalid-value**`)]);
    for (const end of ["\n// done", "\n{/* done */}"]) {
      expect(findings(`${psi}${pair}${end}`), end).toEqual([expect.stringContaining("`2:9` **invalid-value**")]);
    }
  });

  it("counts lines as the parser does", () => {
    for (const end of ["\n", "\r\n", "\r", "\u2028"]) {
      const code = ['import { Button } from "@handamade/psi-react";', '<Button size="md">B</Button>', '<Button size="md">A</Button>'].join(end);
      expect(findings(code).map((l) => l.match(/`(\d+:\d+)`/)![1]), JSON.stringify(end)).toEqual(["2:9", "3:9"]);
    }
  });
});
