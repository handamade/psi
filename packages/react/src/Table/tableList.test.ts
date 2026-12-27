import { describe, expect, it } from "vitest";
import { readList } from "./tableList.js";

/** D221. */
describe("readList", () => {
  it("says nothing of depth for a list of ids, and gives the list itself as its members", () => {
    const ids = ["a", "b"];
    const list = readList(ids);
    expect(list.levels).toBeNull();
    expect(list.hasGroups).toBe(false);
    expect(list.members()).toBe(ids);
    expect(list.parentOf(1)).toBe(-1);
  });

  it("puts the rows after a group one level deeper", () => {
    const list = readList(["loose", { id: "G", group: true }, "a", "b", { id: "H", group: true }, "c"]);
    expect([...list.levels!]).toEqual([1, 1, 2, 2, 1, 2]);
    expect(list.hasGroups).toBe(true);
    expect(list.members()).toEqual(["loose", "a", "b", "c"]);
    expect([0, 1, 2, 3, 4, 5].map(list.parentOf)).toEqual([-1, -1, 1, 1, -1, 4]);
  });

  it("takes a level from the entry, for groups in groups", () => {
    const list = readList([
      { id: "G", group: true },
      { id: "G1", group: true, level: 2 },
      "a",
      { id: "G2", group: true, level: 2 },
      { id: "total", level: 1 },
    ]);
    expect([...list.levels!]).toEqual([1, 2, 3, 2, 1]);
    expect([0, 1, 2, 3, 4].map(list.parentOf)).toEqual([-1, 0, 1, 0, -1]);
  });

  it("finds a row by its id, with or without a hint", () => {
    for (const list of [readList(["a", "b", "c"]), readList(["a", { id: "b" }, "c"])]) {
      expect(list.indexOf("b")).toBe(1);
      expect(list.indexOf("b", 1)).toBe(1);
      expect(list.indexOf("b", 2)).toBe(1);
      expect(list.indexOf("b", 9)).toBe(1);
      expect(list.indexOf("x", 0)).toBe(-1);
    }
  });
});

describe("a row's place in its group", () => {
  it("counts the whole list, group by group", () => {
    const list = readList([
      { id: "A", group: true }, "a1", "a2",
      { id: "B", group: true },
      { id: "C", group: true }, { id: "C1", group: true, level: 2 }, "c11", { id: "C2", group: true, level: 2 }, "c21", "c22",
    ]);
    const all = list.rows.map((_, i) => Object.values(list.amongOf(i)).join("/"));
    expect(all).toEqual(["1/3", "1/2", "2/2", "2/3", "3/3", "1/2", "1/1", "2/2", "1/2", "2/2"]);
  });

  it("does not run on where a deeper row comes first", () => {
    const list = readList([{ id: "a", level: 3 }, { id: "b", level: 1 }, { id: "c", level: 3 }]);
    expect(list.rows.map((_, i) => Object.values(list.amongOf(i)).join("/"))).toEqual(["1/1", "1/1", "1/1"]);
  });
});
