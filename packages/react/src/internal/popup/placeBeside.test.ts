import { describe, expect, it } from "vitest";
import { placeBeside } from "./placeBeside.js";

const view = { width: 700, height: 400 };
/** A 60 by 24 trigger. */
const at = (left: number, top: number) => ({ left, top, right: left + 60, bottom: top + 24 });
const place = (side: "top" | "bottom" | "left" | "right", anchor: ReturnType<typeof at>, width = 100, height = 32, v = view) =>
  placeBeside({ anchor, side, width, height, view: v });

describe("placeBeside (D186)", () => {
  it("centres on the trigger, on the asked side", () => {
    expect(place("top", at(300, 200))).toEqual({ left: 280, top: 168 });
    expect(place("bottom", at(300, 200))).toEqual({ left: 280, top: 224 });
    expect(place("left", at(300, 200))).toEqual({ left: 200, top: 196 });
    expect(place("right", at(300, 200))).toEqual({ left: 360, top: 196 });
  });

  it("flips when the asked side has no room", () => {
    expect(place("top", at(300, 8)).top).toBe(32);
    expect(place("bottom", at(300, 370)).top).toBe(338);
    expect(place("left", at(8, 200)).left).toBe(68);
    expect(place("right", at(630, 200)).left).toBe(530);
  });

  it("slides to stay in the window", () => {
    expect(place("top", at(8, 200)).left).toBe(0);
    expect(place("top", at(630, 200)).left).toBe(600);
    expect(place("left", at(300, 0)).top).toBe(0);
    expect(place("right", at(300, 380)).top).toBe(368);
  });

  it("starts at the window's edge when it is wider than the window", () => {
    expect(place("top", at(100, 200), 900).left).toBe(0);
  });

  it("goes above, then below, when neither side of the trigger has room", () => {
    expect(place("left", at(100, 200), 260, 64, { width: 260, height: 400 })).toEqual({ left: 0, top: 136 });
    expect(place("right", at(100, 8), 260, 64, { width: 260, height: 400 })).toEqual({ left: 0, top: 32 });
  });

  it("taller than the room above and below, it is capped on the larger side", () => {
    expect(place("top", at(100, 150), 200, 300)).toEqual({ left: 30, top: 174, maxHeight: 226 });
    expect(place("bottom", at(100, 250), 200, 300)).toEqual({ left: 30, top: 0, maxHeight: 250 });
  });
});
