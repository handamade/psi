import { describe, expect, it } from "vitest";
import { MARKERS, markerPath } from "./markers";

describe("markers", () => {
  it("gives six series six shapes, in order", () => {
    expect(MARKERS).toEqual(["circle", "square", "triangle", "diamond", "cross", "ring"]);
  });
  it("draws each shape as a closed path centred on the point", () => {
    for (const shape of MARKERS) expect(markerPath(shape, 10, 10)).toMatch(/^M.*Z$/);
    expect(markerPath("square", 10, 10, 4)).toBe("M6,6h8v8h-8Z");
  });
});
