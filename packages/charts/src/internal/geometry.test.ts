import { describe, expect, it } from "vitest";
import { labelEvery, roundedBar } from "./geometry";

describe("geometry", () => {
  it("rounds only the data end of a bar", () => {
    expect(roundedBar(0, 0, 10, 20, "top")).toBe("M0,20V4Q0,0 4,0H6Q10,0 10,4V20Z");
    expect(roundedBar(0, 0, 10, 0, "top")).toBe("");
  });
  it("draws a square segment with radius 0", () => {
    expect(roundedBar(0, 0, 10, 20, "top", 0)).toBe("M0,20V0Q0,0 0,0H10Q10,0 10,0V20Z");
  });
  it("thins labels to keep them 48px apart", () => {
    expect(labelEvery(12, 240)).toBe(3);
    expect(labelEvery(4, 400)).toBe(1);
  });
});
