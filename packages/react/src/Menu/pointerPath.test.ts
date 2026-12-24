import { describe, it, expect } from "vitest";
import { isOnTheWay } from "./pointerPath.js";

// A submenu to the right of an item, 200px wide and 300px tall from its top.
const right = { left: 200, right: 400, top: 100, bottom: 400 };
const left = { left: 0, right: 100, top: 100, bottom: 400 };

describe("isOnTheWay (D204)", () => {
  it("is inside the triangle from where the pointer left to the near edge", () => {
    const from = { x: 120, y: 118 };
    expect(isOnTheWay(from, { x: 150, y: 170 }, right)).toBe(true);
    expect(isOnTheWay(from, { x: 190, y: 350 }, right)).toBe(true);
  });

  it("is not straight down, back, or above it", () => {
    const from = { x: 120, y: 118 };
    expect(isOnTheWay(from, { x: 120, y: 170 }, right)).toBe(false);
    expect(isOnTheWay(from, { x: 90, y: 140 }, right)).toBe(false);
    expect(isOnTheWay(from, { x: 180, y: 90 }, right)).toBe(false);
  });

  it("forgives the first pixels, before the direction is clear", () => {
    expect(isOnTheWay({ x: 120, y: 130 }, { x: 121, y: 133 }, right)).toBe(true);
  });

  it("works to the left too", () => {
    const from = { x: 180, y: 118 };
    expect(isOnTheWay(from, { x: 150, y: 170 }, left)).toBe(true);
    expect(isOnTheWay(from, { x: 200, y: 170 }, left)).toBe(false);
  });

  it("is never so for a submenu under its item", () => {
    expect(isOnTheWay({ x: 100, y: 90 }, { x: 105, y: 95 }, { left: 20, right: 200, top: 100, bottom: 300 })).toBe(false);
  });
});
