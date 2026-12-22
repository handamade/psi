import { describe, expect, it } from "vitest";
import { addDecimal, compareDecimal, fractionLength, padFraction, toDecimal } from "./decimal.js";

describe("toDecimal: a plain decimal string from a prop (D178)", () => {
  it.each([
    ["1234.50", "1234.50"],
    ["-0.5", "-0.5"],
    ["+7", "7"],
    ["007", "7"],
    [".5", "0.5"],
    ["5.", "5"],
    ["-0", "0"],
    ["-0.00", "0.00"],
    [" 12 ", "12"],
    ["123456789012345678901234567890.123456789", "123456789012345678901234567890.123456789"],
    [100, "100"],
    [0.0001, "0.0001"],
    [1e-7, "0.0000001"],
    [-2.5e-7, "-0.00000025"],
    [1e21, "1000000000000000000000"],
    ["1.5e3", "1500"],
  ])("%s is %s", (input, expected) => {
    expect(toDecimal(input)).toBe(expected);
  });

  it.each(["", " ", ".", "-", "abc", "1,5", "1 000", "1.2.3", "0x10", "1e9999", NaN, Infinity])("%s is not a decimal", (input) => {
    expect(toDecimal(input)).toBeNull();
  });
});

describe("arithmetic is exact (D178)", () => {
  it.each([
    ["1.08500", "0.0001", "1.08510"],
    ["1.08500", "-0.0001", "1.08490"],
    ["0.1", "0.2", "0.3"],
    ["0.95", "0.1", "1.05"],
    ["-0.05", "0.1", "0.05"],
    ["0.10", "-0.10", "0.00"],
    ["9007199254740993", "1", "9007199254740994"],
    ["0", "1", "1"],
    ["-1", "0.5", "-0.5"],
  ])("%s + %s = %s", (a, b, sum) => {
    expect(addDecimal(a, b)).toBe(sum);
  });

  it("compares by value, not by text", () => {
    expect(compareDecimal("12.5", "12.50")).toBe(0);
    expect(compareDecimal("9", "10")).toBe(-1);
    expect(compareDecimal("-9", "-10")).toBe(1);
    expect(compareDecimal("9007199254740993", "9007199254740992")).toBe(1);
  });
});

describe("decimal places", () => {
  it("pads, and never cuts a digit that counts", () => {
    expect(padFraction("12.5", 2)).toBe("12.50");
    expect(padFraction("12", 2)).toBe("12.00");
    expect(padFraction("12.500", 2)).toBe("12.50");
    expect(padFraction("12.345", 2)).toBe("12.345");
    expect(padFraction("12.00", 0)).toBe("12");
    expect(padFraction("12.50", undefined)).toBe("12.50");
  });
  it("counts them", () => {
    expect(fractionLength("12")).toBe(0);
    expect(fractionLength("12.345")).toBe(3);
  });
});
