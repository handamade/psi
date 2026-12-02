import { describe, expect, it } from "vitest";

import { expandSpecimen, literalValues, uncovered, type Specimen } from "../src/specimen";
import type { ExportInfo } from "../src/types";

const info: ExportInfo = {
  name: "Thing",
  description: "",
  props: [
    { name: "variant", type: '"a" | "b"', required: false, default: "a", description: "" },
    { name: "size", type: "24 | 32", required: false, default: 32, description: "" },
    { name: "open", type: "boolean", required: false, default: null, description: "" },
  ],
};
type P = { variant?: string; size?: number; open?: boolean };
const of = (s: Partial<Specimen<P>>) => ({ render: () => null, ...s }) as Specimen;

describe("literalValues", () => {
  it("reads numbers and strings, and nothing else", () => {
    expect(literalValues("24 | 32")).toEqual([24, 32]);
    expect(literalValues('"a" | "b"')).toEqual(["a", "b"]);
    for (const t of ["boolean", "string", "string | null", '"sidebar"', "(a: string) => void"]) {
      expect(literalValues(t), t).toBeNull();
    }
  });
});

describe("expandSpecimen", () => {
  it("crosses two axes", () => {
    const g = expandSpecimen("thing", info, of({ rows: "variant", columns: "size" }));
    expect(g.cells.map((c) => c.id)).toEqual(["thing/a/24", "thing/a/32", "thing/b/24", "thing/b/32"]);
    expect(g.cells[2]).toMatchObject({ label: "b, 24", props: { variant: "b", size: 24 }, variant: "b", size: "24" });
  });

  it("fills the filter values of a one-axis cell from the defaults", () => {
    const g = expandSpecimen("thing", info, of({ rows: "variant" }));
    expect(g.cells.map((c) => [c.id, c.variant, c.size])).toEqual([["thing/a", "a", "32"], ["thing/b", "b", "32"]]);
  });

  it("makes one cell of no axes, then one per extra", () => {
    const g = expandSpecimen("thing", info, of({ extras: { open: { open: true } } }));
    expect(g.cells.map((c) => c.id)).toEqual(["thing/default", "thing/+open"]);
    expect(g.cells[1].props).toEqual({ open: true });
  });

  it("puts an extra in the column its props give, else the default's, else none", () => {
    const x = { extras: { plain: { open: true }, big: { size: 24 } } };
    const g = expandSpecimen("thing", info, of({ rows: "variant", columns: "size", ...x }));
    const col = (id: string) => g.cells.find((c) => c.id === `thing/+${id}`)!.column;
    expect(col("plain")).toBe("32");
    expect(col("big")).toBe("24");
    const skipped = expandSpecimen("thing", info, of({ columns: "size", skip: [{ prop: "size", value: 32, reason: "r" }], extras: x.extras }));
    expect(skipped.cells.find((c) => c.id === "thing/+plain")!.column).toBe("");
    const noDefault = { ...info, props: info.props.map((p) => (p.name === "size" ? { ...p, default: null } : p)) };
    expect(expandSpecimen("thing", noDefault, of({ columns: "size", extras: x.extras })).cells.find((c) => c.id === "thing/+plain")!.column).toBe("");
    expect(expandSpecimen("thing", info, of(x)).cells.find((c) => c.id === "thing/+plain")!.column).toBe("");
  });

  it("refuses an axis that is not a literal prop, and a skip with no reason", () => {
    expect(() => expandSpecimen("thing", info, of({ rows: "open" }))).toThrow(/"open" is not a prop with literal values/);
    expect(() => expandSpecimen("thing", info, of({ skip: [{ prop: "size", reason: " " }] }))).toThrow(/no reason/);
  });
});

describe("uncovered", () => {
  const left = (s: Partial<Specimen<P>>) => uncovered(info, of(s), expandSpecimen("thing", info, of(s)));
  it("lists what is not shown, not the default and not skipped", () => {
    expect(left({ rows: "variant" })).toEqual(["size=24"]);
    expect(left({ rows: "variant", skip: [{ prop: "size", value: 24, reason: "r" }] })).toEqual([]);
    expect(left({ extras: { b: { variant: "b" } }, skip: [{ prop: "size", reason: "r" }] })).toEqual([]);
  });
});
