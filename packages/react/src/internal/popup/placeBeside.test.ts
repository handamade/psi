import { describe, expect, it } from "vitest";
import { placeAtCorner, placeBeside } from "./placeBeside.js";

const view = { width: 700, height: 400 };
/** A 60 by 24 trigger. */
const at = (left: number, top: number) => ({ left, top, right: left + 60, bottom: top + 24 });
const place = (side: "top" | "bottom" | "left" | "right", anchor: ReturnType<typeof at>, width = 100, height = 32, v = view) =>
  placeBeside({ anchor, side, width, height, view: v });

describe("placeBeside (D186)", () => {
  it("centres on the trigger, on the asked side", () => {
    expect(place("top", at(300, 200))).toEqual({ side: "top", left: 280, top: 168 });
    expect(place("bottom", at(300, 200))).toEqual({ side: "bottom", left: 280, top: 224 });
    expect(place("left", at(300, 200))).toEqual({ side: "left", left: 200, top: 196 });
    expect(place("right", at(300, 200))).toEqual({ side: "right", left: 360, top: 196 });
  });

  it("starts level with the trigger when asked, and slides up at the window's end (D204)", () => {
    const place = (y: number, height: number) =>
      placeBeside({ anchor: { left: 100, right: 200, top: y, bottom: y + 30 }, side: "right", width: 80, height, view: { width: 600, height: 400 }, alignStart: true });
    expect(place(50, 200)).toEqual({ side: "right", left: 200, top: 50 });
    expect(place(300, 200)).toEqual({ side: "right", left: 200, top: 200 });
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

  it("above or below, has the height it has there (D204)", () => {
    const place = (y: number) =>
      placeBeside({ anchor: { left: 40, right: 200, top: y, bottom: y + 30 }, side: "right", width: 180, height: 100, stackedHeight: 110, view: { width: 240, height: 400 }, alignStart: true });
    expect(place(200)).toMatchObject({ side: "top", top: 90 });
    expect(place(105)).toMatchObject({ side: "bottom", top: 135 });
  });

  it("goes above, then below, when neither side of the trigger has room", () => {
    expect(place("left", at(100, 200), 260, 64, { width: 260, height: 400 })).toEqual({ side: "top", left: 0, top: 136 });
    expect(place("right", at(100, 8), 260, 64, { width: 260, height: 400 })).toEqual({ side: "bottom", left: 0, top: 32 });
  });

  it("taller than the room above and below, it is capped on the larger side", () => {
    expect(place("top", at(100, 150), 200, 300)).toEqual({ side: "bottom", left: 30, top: 174, maxHeight: 226 });
    expect(place("bottom", at(100, 250), 200, 300)).toEqual({ side: "top", left: 30, top: 0, maxHeight: 250 });
  });
});

describe("placeAtCorner (D198)", () => {
  const corner = (
    anchor: ReturnType<typeof at>,
    { width = 200, height = 100, below = true, alignRight = false, v = view } = {},
  ) => placeAtCorner({ anchor, width, height, below, alignRight, view: v });

  it("hangs from the asked corner", () => {
    const anchor = at(300, 200);
    expect(corner(anchor)).toEqual({ left: 300, top: 224 });
    expect(corner(anchor, { alignRight: true })).toEqual({ left: 160, top: 224 });
    expect(corner(anchor, { below: false })).toEqual({ left: 300, top: 100 });
  });

  it("goes to the other side when only that has room", () => {
    expect(corner(at(300, 350))).toEqual({ left: 300, top: 250 });
    expect(corner(at(300, 20), { below: false })).toEqual({ left: 300, top: 44 });
  });

  it("takes the other edge when only that fits, else slides", () => {
    expect(corner(at(600, 200))).toEqual({ left: 460, top: 224 });
    expect(corner(at(20, 200), { alignRight: true })).toEqual({ left: 20, top: 224 });
    const phone = { width: 320, height: 400 };
    expect(corner(at(150, 200), { width: 300, v: phone })).toEqual({ left: 20, top: 224 });
    expect(corner(at(150, 200), { width: 400, v: phone })).toEqual({ left: 0, top: 224 });
  });

  it("taller than the room above and below, it is capped on the larger side", () => {
    expect(corner(at(300, 100), { height: 500, below: false })).toEqual({ left: 300, top: 124, maxHeight: 276 });
    expect(corner(at(300, 300), { height: 500 })).toEqual({ left: 300, top: 0, maxHeight: 300 });
  });

  it("stays on the asked side when both are as large", () => {
    expect(corner(at(300, 188), { height: 300, below: false })).toMatchObject({ top: 0, maxHeight: 188 });
  });
});
