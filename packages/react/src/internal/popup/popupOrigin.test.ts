import { describe, expect, it, vi } from "vitest";
import { aimAt, layoutRect, originBeside } from "./popupOrigin.js";

const box = (left: number, top: number, width: number, height: number) => ({
  left, top, right: left + width, bottom: top + height, width, height,
});
/** A button 100 wide and 32 high. */
const button = box(300, 200, 100, 32);

describe("originBeside (D231)", () => {
  it.each([
    ["under it, from its start edge", box(300, 236, 180, 120), "0% 0%"],
    ["under it, from its end edge", box(220, 236, 180, 120), "100% 0%"],
    ["over it, from its start edge", box(300, 76, 180, 120), "0% 100%"],
    ["over it, from its end edge", box(220, 76, 180, 120), "100% 100%"],
    ["with the panel's own margin along it", box(304, 236, 180, 120), "0% 0%"],
    ["beside it on the right, level with its top", box(404, 195, 180, 120), "0% 0%"],
    ["beside it on the left, level with its top", box(116, 195, 180, 120), "100% 0%"],
    ["beside it, up from its bottom", box(404, 117, 180, 120), "0% 100%"],
  ])("%s", (_, panel, origin) => {
    expect(originBeside(panel, button)).toBe(origin);
  });

  it("starts at the middle of the control when they share both edges, or neither", () => {
    expect(originBeside(box(302, 236, 96, 120), button)).toBe("48px 0%"); // as wide as it
    expect(originBeside(box(200, 236, 300, 120), button)).toBe("150px 0%"); // centred on it
    expect(originBeside(box(280, 176, 60, 24), button)).toBe("60px 100%"); // held inside the panel
  });

  it("starts at the middle of the control when the panel lies over it", () => {
    expect(originBeside(box(200, 100, 300, 300), button)).toBe("150px 116px");
  });
});

describe("layoutRect (D231)", () => {
  const panel = (drawn: ReturnType<typeof box>, scale: string, transformOrigin: string, laidOut = { width: 200, height: 100 }) => {
    const el = document.createElement("div");
    Object.defineProperties(el, { offsetWidth: { value: laidOut.width }, offsetHeight: { value: laidOut.height } });
    el.getBoundingClientRect = () => drawn as DOMRect;
    vi.spyOn(window, "getComputedStyle").mockReturnValue({ scale, transformOrigin } as CSSStyleDeclaration);
    return el;
  };

  it("gives the box as it is laid out, whatever the scale and the corner it is drawn from", () => {
    // 200 by 100 at 300, 236, drawn at 0.9 from its bottom right corner.
    const rect = layoutRect(panel(box(320, 246, 180, 90), "0.9", "200px 100px"));
    for (const [key, value] of Object.entries(box(300, 236, 200, 100))) expect(rect[key as "left"]).toBeCloseTo(value, 6);
  });

  it("knows a box that does not have the scale yet, as Chromium's first one", () => {
    expect(layoutRect(panel(box(300, 236, 200.4, 100), "0.9", "100px 50px"))).toEqual(box(300, 236, 200.4, 100));
  });

  it("knows a scaled box whose style names no scale and the last corner, as Firefox's of a flipped panel", () => {
    const el = panel(box(320, 246, 180, 90), "none", "0px 0px");
    el.style.transformOrigin = "100% 100%";
    const rect = layoutRect(el);
    for (const [key, value] of Object.entries(box(300, 236, 200, 100))) expect(rect[key as "left"]).toBeCloseTo(value, 6);
    // A corner in px, beside one in percent.
    el.style.transformOrigin = "200px 100%";
    expect(layoutRect(el).left).toBeCloseTo(300, 6);
  });

  it("is the drawn box when nothing scales it, or there is no layout", () => {
    expect(layoutRect(panel(box(1, 2, 200, 100), "none", "0px 0px"))).toEqual(box(1, 2, 200, 100));
    expect(layoutRect(panel(box(1, 2, 0, 0), "0", "0px 0px"))).toEqual(box(1, 2, 0, 0));
    expect(layoutRect(panel(box(1, 2, 3, 4), "none", "0px 0px", { width: 0, height: 0 }))).toEqual(box(1, 2, 3, 4));
  });
});

describe("aimAt (D231)", () => {
  const placed = (rect: ReturnType<typeof box>) => {
    const el = document.createElement("div");
    el.getBoundingClientRect = () => rect as DOMRect;
    return el;
  };

  it("writes the origin", () => {
    vi.restoreAllMocks();
    const panel = placed(box(220, 236, 180, 120));
    aimAt(panel, placed(button));
    expect(panel.style.transformOrigin).toBe("100% 0%");
    expect(panel.hasAttribute("data-psi-still")).toBe(false);
  });

  it("holds a panel still whose control has no box, and lets it go again", () => {
    const panel = placed(box(220, 236, 180, 120));
    aimAt(panel, placed(box(0, 0, 0, 0)));
    expect(panel.hasAttribute("data-psi-still")).toBe(true);
    aimAt(panel, placed(button));
    expect(panel.hasAttribute("data-psi-still")).toBe(false);
  });

  it("leaves a hidden panel, and a DOM without layout, alone", () => {
    const panel = placed(box(0, 0, 0, 0));
    aimAt(panel, placed(box(0, 0, 0, 0)));
    expect(panel.getAttribute("style")).toBeNull();
    expect(panel.hasAttribute("data-psi-still")).toBe(false);
  });
});
