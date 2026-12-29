import { describe, expect, it } from "vitest";
import { at, isOpaque, wayOf } from "./way.js";

const samples = [0, 0.5, 1.04, 1];

describe("wayOf (D230)", () => {
  it("moves both edges by the same share of their own way", () => {
    expect(wayOf({ start: 0, end: 40 }, { start: 100, end: 160 }, { start: 0, end: 400 }, samples)).toEqual([
      { start: 0, end: 40 },
      { start: 50, end: 100 },
      { start: 104, end: 164.8 },
      { start: 100, end: 160 },
    ]);
  });

  it("never passes the first or the last item: it gets narrower against it", () => {
    const right = wayOf({ start: 0, end: 40 }, { start: 100, end: 160 }, { start: 0, end: 160 }, samples);
    expect(right[2]).toEqual({ start: 104, end: 160 });
    const left = wayOf({ start: 100, end: 160 }, { start: 0, end: 40 }, { start: 0, end: 160 }, samples);
    expect(left[2]!.start).toBe(0);
    expect(left[2]!.end).toBeCloseTo(35.2);
  });

  it("starts where the last one was, also from past an item", () => {
    const from = { start: -3, end: 40 };
    expect(wayOf(from, { start: 100, end: 160 }, { start: 0, end: 160 }, samples)[0]).toEqual({ start: 0, end: 40 });
  });
});

describe("at", () => {
  const way = [{ start: 0, end: 10 }, { start: 10, end: 30 }, { start: 20, end: 40 }];

  it("reads the edges at a share of the time", () => {
    expect(at(way, 0)).toEqual(way[0]);
    expect(at(way, 0.25)).toEqual({ start: 5, end: 20 });
    expect(at(way, 1)).toEqual(way[2]);
  });
});

describe("isOpaque", () => {
  it.each([
    ["rgb(255, 255, 255)", true],
    ["oklch(0.98 0.01 80)", true],
    ["color(srgb 1 1 1)", true],
    ["rgba(0, 0, 0, 0)", false],
    ["rgba(255, 255, 255, 0.5)", false],
    ["oklch(0.98 0.01 80 / 0.4)", false],
    ["color(srgb 1 1 1 / 1)", true],
    ["transparent", false],
  ])("%s: %s", (color, opaque) => {
    expect(isOpaque(color)).toBe(opaque);
  });
});
