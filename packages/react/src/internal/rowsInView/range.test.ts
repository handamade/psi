import { describe, expect, it } from "vitest";
import { OVERSCAN, placesToDraw, rangeInView } from "./range.js";

/** D221: which of many rows are drawn. */
const view = { top: 0, height: 400, size: 40, count: 1000 };

describe("rangeInView", () => {
  it("draws what is seen and six either side, inside the list", () => {
    expect(rangeInView(view)).toEqual({ first: 0, last: 10 + OVERSCAN });
    expect(rangeInView({ ...view, top: 4000 })).toEqual({ first: 94, last: 116 });
    expect(rangeInView({ ...view, top: 39_600 })).toEqual({ first: 984, last: 1000 });
  });

  it("counts a row that is seen in part", () => {
    expect(rangeInView({ ...view, top: 4010 })).toEqual({ first: 94, last: 117 });
  });

  it("keeps the range while three rows are to spare, so not every row scrolled past draws again", () => {
    const was = rangeInView({ ...view, top: 4000 });
    expect(rangeInView({ ...view, top: 4120 }, was)).toBe(was);
    expect(rangeInView({ ...view, top: 3880 }, was)).toBe(was);
    expect(rangeInView({ ...view, top: 4121 }, was)).toEqual({ first: 97, last: 120 });
  });

  it("draws more past the view when it is asked to, and moves the range when half of them are left", () => {
    const was = rangeInView({ ...view, top: 4000 }, undefined, 14);
    expect(was).toEqual({ first: 86, last: 124 });
    expect(rangeInView({ ...view, top: 4280 }, was, 14)).toBe(was);
    expect(rangeInView({ ...view, top: 4281 }, was, 14)).toEqual({ first: 93, last: 132 });
  });

  it("keeps the range at either end of the list, where there is nothing to spare", () => {
    const start = rangeInView(view);
    expect(rangeInView({ ...view, top: 1 }, start)).toBe(start);
    const end = rangeInView({ ...view, top: 39_600 });
    expect(rangeInView({ ...view, top: 39_599 }, end)).toBe(end);
  });

  it("lets go of a range much larger than the view", () => {
    expect(rangeInView({ ...view, top: 4000 }, { first: 0, last: 1000 })).toEqual({ first: 94, last: 116 });
  });

  it("draws the nearest rows when nothing is seen: above, below, or a list with no box", () => {
    expect(rangeInView({ ...view, top: -5000, height: 0 })).toEqual({ first: 0, last: OVERSCAN });
    expect(rangeInView({ ...view, top: 90_000, height: 0 })).toEqual({ first: 994, last: 1000 });
  });

  it("takes an empty list and a list that got shorter", () => {
    expect(rangeInView({ ...view, count: 0 })).toEqual({ first: 0, last: 0 });
    expect(rangeInView({ ...view, top: 4000, count: 20 }, { first: 94, last: 116 })).toEqual({ first: 14, last: 20 });
  });
});

describe("placesToDraw", () => {
  it("is the range, and the kept row where it belongs", () => {
    expect(placesToDraw({ first: 3, last: 6 }, -1, 100)).toEqual([3, 4, 5]);
    expect(placesToDraw({ first: 3, last: 6 }, 4, 100)).toEqual([3, 4, 5]);
    expect(placesToDraw({ first: 3, last: 6 }, 0, 100)).toEqual([0, 3, 4, 5]);
    expect(placesToDraw({ first: 3, last: 6 }, 50, 100)).toEqual([3, 4, 5, 50]);
  });

  it("does not go past a list that got shorter since", () => {
    expect(placesToDraw({ first: 3, last: 9 }, 50, 5)).toEqual([3, 4]);
    expect(placesToDraw({ first: 30, last: 40 }, -1, 5)).toEqual([]);
  });
});
