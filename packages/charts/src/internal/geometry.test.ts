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
  it("rounds the bottom, left and right ends, each clamped to the bar", () => {
    expect(roundedBar(0, 0, 10, 20, "bottom")).toBe("M0,0H10V16Q10,20 6,20H4Q0,20 0,16Z");
    expect(roundedBar(0, 0, 20, 10, "right")).toBe("M0,0H16Q20,0 20,4V6Q20,10 16,10H0Z");
    expect(roundedBar(0, 0, 20, 10, "left")).toBe("M20,0V10H4Q0,10 0,6V4Q0,0 4,0Z");
    expect(roundedBar(0, 0, 2, 10, "right")).toBe("M0,0H0Q2,0 2,2V8Q2,10 0,10H0Z");
    expect(roundedBar(0, 0, 0, 10, "left")).toBe("");
  });
  it("labels every category when the length is not a number (D187)", () => {
    expect(labelEvery(10, NaN)).toBe(1);
    expect(labelEvery(10, 0)).toBe(10);
  });
});
