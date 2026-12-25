import { describe, expect, it } from "vitest";
import { matchIcons } from "../lib/icons";

const icons = [
  { name: "IconTrash", keywords: ["delete", "remove", "bin"] },
  { name: "IconArrowUp", keywords: ["ascending", "increase"] },
  { name: "IconArrowUpRight", keywords: ["external", "open"] },
];
const found = (q: string) => matchIcons(icons, q).map((i) => i.name);

describe("matchIcons (D217)", () => {
  it("finds by name, with spaces or without, and by keyword", () => {
    expect(found("trash")).toEqual(["IconTrash"]);
    expect(found("arrow up")).toEqual(["IconArrowUp", "IconArrowUpRight"]);
    expect(found("IconArrowUpRight")).toEqual(["IconArrowUpRight"]);
    expect(found("Delete")).toEqual(["IconTrash"]);
    expect(found("right external")).toEqual(["IconArrowUpRight"]);
  });
  it("gives every icon for an empty search, and none for a word no icon has", () => {
    expect(found("  ")).toHaveLength(3);
    expect(found("zebra")).toEqual([]);
  });
});
