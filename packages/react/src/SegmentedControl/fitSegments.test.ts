import { describe, it, expect } from "vitest";
import { fitSegments, fitWithHysteresis } from "./fitSegments.js";

const base = {
  widths: [100, 100, 100, 100],
  moreWidth: 70,
  chevronExtra: 20,
  selected: 0,
  fill: false,
};

describe("fitSegments (D170)", () => {
  it("shows every segment, with no More button, when they all fit", () => {
    expect(fitSegments({ ...base, available: 400 })).toBe(4);
  });

  it("hides trailing segments one at a time, leaving room for the More button", () => {
    expect(fitSegments({ ...base, available: 399 })).toBe(3); // 300 + 70
    expect(fitSegments({ ...base, available: 369 })).toBe(2); // 200 + 70
  });

  it("collapses to the More button alone below two shown segments", () => {
    expect(fitSegments({ ...base, available: 269 })).toBe(0);
  });

  it("sizes the button by a hidden selection's label plus the chevron", () => {
    // Selected is index 3: at three shown it is hidden, the button is 120.
    expect(fitSegments({ ...base, selected: 3, available: 390 })).toBe(2); // 300 + 120 > 390; 200 + 120 fits
    const wideLast = { ...base, widths: [100, 100, 100, 150], selected: 3 }; // button 170
    expect(fitSegments({ ...wideLast, available: 449 })).toBe(2); // 300 + 170 does not fit
    expect(fitSegments({ ...wideLast, selected: 0, available: 449 })).toBe(3); // 300 + 70 does
  });

  it("fills: a count fits while the equal share holds the widest shown segment", () => {
    const fill = { ...base, widths: [60, 140, 60, 60], fill: true };
    expect(fitSegments({ ...fill, available: 560 })).toBe(4);
    expect(fitSegments({ ...fill, available: 559 })).toBe(3); // 3 × 140 + 70 = 490
    expect(fitSegments({ ...fill, available: 489 })).toBe(2); // 2 × 140 + 70 = 350
  });

  it("brings a segment back only past the margin, so a boundary width does not flicker", () => {
    expect(fitWithHysteresis({ ...base, available: 370 }, 2)).toBe(2); // 3 needs 370 + 4
    expect(fitWithHysteresis({ ...base, available: 374 }, 2)).toBe(3);
    expect(fitWithHysteresis({ ...base, available: 369 }, 3)).toBe(2); // shrinking is immediate
  });
});
