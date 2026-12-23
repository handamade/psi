import { describe, expect, it } from "vitest";
import { spreadLabels } from "./labels";

describe("spreadLabels", () => {
  it("keeps labels where they want to be when they do not collide", () => {
    expect(spreadLabels([10, 50, 90], 16, 0, 100)).toEqual([10, 50, 90]);
  });
  it("pushes colliding labels apart, keeping their order", () => {
    expect(spreadLabels([50, 52, 51], 16, 0, 100)).toEqual([50, 82, 66]);
  });
  it("pulls labels back inside the bounds", () => {
    expect(spreadLabels([98, 99], 16, 0, 100)).toEqual([84, 100]);
  });
  it("returns null when they cannot fit", () => {
    expect(spreadLabels([0, 0, 0], 16, 0, 20)).toBeNull();
  });
  it("returns null for a position that is not a number (D187)", () => {
    expect(spreadLabels([10, NaN], 16, 0, 100)).toBeNull();
  });
});
