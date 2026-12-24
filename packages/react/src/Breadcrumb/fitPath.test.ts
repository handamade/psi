import { describe, expect, it } from "vitest";
import { fitPath, isCut } from "./fitPath.js";

// Five levels of 100px, 4px apart, and a 40px button: 516px in full.
const five = { widths: [100, 100, 100, 100, 100], more: 40, gap: 4 };

describe("fitPath (D204)", () => {
  it.each([
    [600, 0],
    [516, 0],
    [515, 1], // a level less, and the button: 4 x 100 + 40 + 4 x 4 = 456
    [456, 1],
    [455, 2],
    [352, 2],
    [351, 3],
    [248, 3],
  ])("in %ipx cuts %i levels", (room, cut) => {
    expect(fitPath({ ...five, room })).toBe(cut);
  });

  it("lets the current page's name shrink to 120px before the first level goes", () => {
    const long = { widths: [80, 100, 400], more: 40, gap: 4 };
    expect(fitPath({ ...long, room: 300 })).toBe(1);
    expect(fitPath({ ...long, room: 248 })).toBe(1); // 80 + 40 + 120 + 8
    expect(fitPath({ ...long, room: 247 })).toBe(2);
  });

  it("with two levels has only the first to cut, and with one none", () => {
    expect(fitPath({ widths: [100, 300], more: 40, gap: 4, room: 224 })).toBe(0);
    expect(fitPath({ widths: [100, 300], more: 40, gap: 4, room: 223 })).toBe(1);
    expect(fitPath({ widths: [300], more: 40, gap: 4, room: 50 })).toBe(0);
  });

  it("does not cut for a rounding error", () => {
    expect(fitPath({ ...five, room: 515.7 })).toBe(0);
  });
});

describe("isCut (D204)", () => {
  const cutOf = (cut: number, count: number) => Array.from({ length: count }, (_, i) => i).filter((i) => isCut(i, cut, count));
  it("goes from the second level on, and takes the first one last", () => {
    expect(cutOf(0, 5)).toEqual([]);
    expect(cutOf(2, 5)).toEqual([1, 2]);
    expect(cutOf(3, 5)).toEqual([1, 2, 3]);
    expect(cutOf(4, 5)).toEqual([0, 1, 2, 3]);
    expect(cutOf(1, 2)).toEqual([0]);
  });
});
