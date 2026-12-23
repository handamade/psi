import { describe, expect, it } from "vitest";
import { segmentSpan, stackRow } from "./stack";

describe("stackRow", () => {
  it("stacks positives up and negatives down from zero, in order", () => {
    const s = stackRow([
      { key: "a", value: 3 },
      { key: "b", value: -2 },
      { key: "c", value: 4 },
      { key: "d", value: null },
      { key: "e", value: -1 },
    ]);
    expect(s).toEqual([
      { key: "a", value: 3, start: 0, end: 3, outermost: false },
      { key: "b", value: -2, start: 0, end: -2, outermost: false },
      { key: "c", value: 4, start: 3, end: 7, outermost: true },
      { key: "e", value: -1, start: -2, end: -3, outermost: true },
    ]);
  });
  it("stacks an all-negative category down from zero", () => {
    expect(stackRow([{ key: "a", value: -4 }, { key: "b", value: -6 }])).toEqual([
      { key: "a", value: -4, start: 0, end: -4, outermost: false },
      { key: "b", value: -6, start: -4, end: -10, outermost: true },
    ]);
  });
  it("skips what is not finite (D187)", () => {
    expect(stackRow([{ key: "a", value: NaN }, { key: "b", value: Infinity }, { key: "c", value: 2 }])).toHaveLength(1);
  });
  it("skips zero values", () => {
    expect(stackRow([{ key: "a", value: 0 }])).toEqual([]);
  });
});

describe("segmentSpan", () => {
  it("leaves a 2px gap at the far end of an inner segment", () => {
    expect(segmentSpan(100, 60, false)).toEqual([62, 100]); // grows upward in px
    expect(segmentSpan(100, 140, false)).toEqual([100, 138]); // grows downward
  });
  it("keeps the outermost segment whole", () => {
    expect(segmentSpan(100, 60, true)).toEqual([60, 100]);
  });
  it("keeps up to 1px of a segment the gap would swallow (D187)", () => {
    expect(segmentSpan(100, 99, false)).toEqual([99, 100]);
    expect(segmentSpan(100, 99.5, false)).toEqual([99.5, 100]);
    expect(segmentSpan(100, 102, false)).toEqual([100, 101]);
    expect(segmentSpan(100, NaN, false)).toBeNull();
    expect(segmentSpan(100, 100, true)).toBeNull();
  });
});
