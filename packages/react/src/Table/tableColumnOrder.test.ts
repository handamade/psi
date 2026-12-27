import { describe, expect, it } from "vitest";
import type { TableColumn } from "./tableColumns.js";
import { gapsFor, movedColumns, stepGap, withWidth } from "./tableColumnOrder.js";

const list = (text: string): TableColumn[] =>
  text.split(" ").map((id) => (id.startsWith("-") ? { id: id.slice(1), visible: false } : { id, visible: true }));
const order = (columns: readonly TableColumn[]) => columns.map((c) => c.id).join("");

describe("where a column may go (D222)", () => {
  it("goes to every place without pins and groups", () => {
    expect(gapsFor(1, { count: 4, pinned: 0, spans: [] })).toEqual([0, 1, 2, 3, 4]);
  });

  it("stays among the pinned ones, or among the others", () => {
    expect(gapsFor(0, { count: 5, pinned: 2, spans: [] })).toEqual([0, 1, 2]);
    expect(gapsFor(3, { count: 5, pinned: 2, spans: [] })).toEqual([2, 3, 4, 5]);
  });

  it("stays in its group, and steps over another one whole", () => {
    const spans = [{ start: 1, end: 3 }];
    expect(gapsFor(1, { count: 5, pinned: 0, spans })).toEqual([1, 2, 3]);
    expect(gapsFor(0, { count: 5, pinned: 0, spans })).toEqual([0, 1, 3, 4, 5]);
    expect(stepGap(0, 1, { count: 5, pinned: 0, spans })).toBe(3);
    expect(stepGap(3, -1, { count: 5, pinned: 0, spans })).toBe(1);
  });

  it("knows groups in groups", () => {
    const spans = [{ start: 0, end: 4 }, { start: 0, end: 2 }];
    expect(gapsFor(0, { count: 6, pinned: 0, spans })).toEqual([0, 1, 2]);
    expect(gapsFor(3, { count: 6, pinned: 0, spans })).toEqual([0, 2, 3, 4]);
  });

  it("has no step past the end", () => {
    expect(stepGap(0, -1, { count: 3, pinned: 0, spans: [] })).toBeUndefined();
    expect(stepGap(2, 1, { count: 3, pinned: 0, spans: [] })).toBeUndefined();
    expect(stepGap(1, 1, { count: 3, pinned: 0, spans: [] })).toBe(3);
  });
});

describe("the list after a move (D222)", () => {
  it("counts places among the visible ones, and leaves the hidden ones by their neighbours", () => {
    const columns = list("a -x b c -y d");
    expect(order(movedColumns(columns, 0, 2))).toBe("xbacyd");
    expect(order(movedColumns(columns, 3, 1))).toBe("axdbcy");
    expect(order(movedColumns(columns, 1, 4))).toBe("axcydb");
  });

  it("is the same list when nothing moves", () => {
    const columns = list("a b c");
    expect(movedColumns(columns, 1, 1)).toBe(columns);
    expect(movedColumns(columns, 1, 2)).toBe(columns);
  });

  it("keeps every entry as it was", () => {
    const columns: TableColumn[] = [{ id: "a", visible: true, width: 90, pinned: "start" }, { id: "b", visible: true, width: 80 }];
    expect(movedColumns(columns, 1, 0)).toEqual([columns[1], columns[0]]);
  });
});

describe("the list after a width (D222)", () => {
  it("sets one, and takes one away", () => {
    const columns: TableColumn[] = [{ id: "a", visible: true }, { id: "b", visible: false, width: 80 }];
    expect(withWidth(columns, "a", 120)).toEqual([{ id: "a", visible: true, width: 120 }, columns[1]]);
    expect(withWidth(columns, "b", undefined)).toEqual([columns[0], { id: "b", visible: false }]);
  });
});
