import { describe, it, expect } from "vitest";
import { segmentsFit } from "./fitSegments.js";

const widths = [100, 100, 100, 100];

describe("segmentsFit (D170)", () => {
  it("fits while the natural widths add up to the room, and not a pixel past it", () => {
    expect(segmentsFit(widths, 400)).toBe(true);
    expect(segmentsFit(widths, 399)).toBe(false);
  });

  it("fills: fits while the equal share holds the widest segment", () => {
    const uneven = [60, 140, 60, 60]; // sum 320, widest 140
    expect(segmentsFit(uneven, 330, { fill: false })).toBe(true);
    expect(segmentsFit(uneven, 330, { fill: true })).toBe(false);
    expect(segmentsFit(uneven, 560, { fill: true })).toBe(true);
  });

  it("comes back from the Select only past the margin, so a boundary width does not flicker", () => {
    expect(segmentsFit(widths, 400, { collapsed: true })).toBe(false);
    expect(segmentsFit(widths, 403, { collapsed: true })).toBe(false);
    expect(segmentsFit(widths, 404, { collapsed: true })).toBe(true);
  });

  it("fits an empty control", () => {
    expect(segmentsFit([], 0)).toBe(true);
  });
});
