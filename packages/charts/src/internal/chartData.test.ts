import { describe, expect, it } from "vitest";
import { tableKeys } from "./chartData";

describe("tableKeys", () => {
  it("lists the category, series, other and compare", () => {
    expect(tableKeys({ x: "m", series: ["a", "b"], other: "o", compare: "c" })).toEqual(["m", "a", "b", "o", "c"]);
    expect(tableKeys({ x: "m", series: ["a"] })).toEqual(["m", "a"]);
  });
});
