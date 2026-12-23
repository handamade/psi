import { describe, expect, it } from "vitest";
import { collapseTarget, collapsedPane, resolveSize, sizeRange, stepSize, type SplitLimits } from "./splitSize.js";

const plain: SplitLimits = { firstMin: 20, secondMin: 30, firstCollapsible: false, secondCollapsible: false };
const first: SplitLimits = { ...plain, firstCollapsible: true };
const second: SplitLimits = { ...plain, secondCollapsible: true };

const both: SplitLimits = { ...plain, firstCollapsible: true, secondCollapsible: true };

describe("splitSize (D171)", () => {
  it("ranges from the first minimum to 100 minus the second, or to a collapsed end", () => {
    expect(sizeRange(plain)).toEqual([20, 70]);
    expect(sizeRange(first)).toEqual([0, 70]);
    expect(sizeRange(second)).toEqual([20, 100]);
  });

  it("rounds and clamps a size from a drag or from the app", () => {
    expect(resolveSize(55.4, plain)).toBe(55);
    expect(resolveSize(5, plain)).toBe(20);
    expect(resolveSize(95, plain)).toBe(70);
  });

  it("snaps a collapsible pane shut below half its minimum, and holds the minimum above it", () => {
    expect(resolveSize(9, first)).toBe(0);
    expect(resolveSize(10, first)).toBe(20);
    expect(resolveSize(86, second)).toBe(100);
    expect(resolveSize(85, second)).toBe(70);
  });

  it("steps within the limits and stops at a plain minimum", () => {
    expect(stepSize(50, -2, plain)).toBe(48);
    expect(stepSize(21, -2, plain)).toBe(20);
    expect(stepSize(20, -2, plain)).toBe(20);
    expect(stepSize(70, 10, plain)).toBe(70);
  });

  it("collapses on a step past a collapsible minimum, and opens at the minimum", () => {
    expect(stepSize(20, -2, first)).toBe(0);
    expect(stepSize(0, -2, first)).toBe(0);
    expect(stepSize(0, 2, first)).toBe(20);
    expect(stepSize(70, 2, second)).toBe(100);
    expect(stepSize(100, -10, second)).toBe(70);
  });

  it("opens a collapsed pane whose minimum is 0 by one step, not at 0", () => {
    const zeroFirst: SplitLimits = { ...first, firstMin: 0 };
    const zeroSecond: SplitLimits = { ...second, secondMin: 0 };
    expect(stepSize(0, 2, zeroFirst)).toBe(2);
    expect(stepSize(0, 10, zeroFirst)).toBe(10);
    expect(stepSize(100, -2, zeroSecond)).toBe(98);
    expect(stepSize(100, -10, zeroSecond)).toBe(90);
    // A minimum above 0 opens at the minimum, whatever the step.
    expect(stepSize(0, 10, first)).toBe(20);
    expect(stepSize(100, -2, second)).toBe(70);
    expect(stepSize(0, 10, { ...first, firstMin: 5 })).toBe(5);
    expect(stepSize(100, -10, { ...second, secondMin: 5 })).toBe(95);
  });

  it("holds at the minimums with both panes collapsible, and shuts at the ends (D192)", () => {
    expect(sizeRange(both)).toEqual([0, 100]);
    expect(resolveSize(20, both)).toBe(20);
    expect(resolveSize(70, both)).toBe(70);
    expect(resolveSize(0, both)).toBe(0);
    expect(resolveSize(100, both)).toBe(100);
    expect(stepSize(20, -2, both)).toBe(0);
    expect(stepSize(70, 2, both)).toBe(100);
  });

  it("with Shift, stops at a minimum on the way to it, and shuts from it (D192)", () => {
    expect(stepSize(25, -10, both)).toBe(20);
    expect(stepSize(20, -10, both)).toBe(0);
    expect(stepSize(65, 10, both)).toBe(70);
    expect(stepSize(70, 10, both)).toBe(100);
    expect(stepSize(25, -10, plain)).toBe(20);
  });

  it("names the collapsed pane and the pane Enter collapses", () => {
    expect(collapsedPane(0, first)).toBe("first");
    expect(collapsedPane(0, plain)).toBeNull();
    expect(collapsedPane(100, second)).toBe("second");
    expect(collapseTarget(plain)).toBeNull();
    expect(collapseTarget({ ...first, secondCollapsible: true })).toBe("first");
    expect(collapseTarget(second)).toBe("second");
  });
});
