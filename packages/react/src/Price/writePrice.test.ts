import { describe, expect, it } from "vitest";
import { writePrice } from "./writePrice.js";

const L = "en-GB";
const parts = (value: string | number, decimals: number, pipDecimals?: number, locale = L) => {
  const p = writePrice(value, { decimals, pipDecimals, locale });
  return p && [p.lead, p.pips, p.rest];
};

describe("writePrice (D223)", () => {
  it.each([
    ["1.08512", 5, ["1.08", "51", "2"]],
    ["1.0851", 4, ["1.08", "51", ""]],
    ["154.327", 3, ["154.", "32", "7"]],
    ["154.32", 2, ["154.", "32", ""]],
  ])("finds the pips of %s with %s decimals", (value, decimals, expected) => {
    expect(parts(value, decimals)).toEqual(expected);
  });

  it("takes them where the app says, across the decimal mark or a group too", () => {
    expect(parts("4520.5", 1, 0)).toEqual(["4,5", "20", ".5"]);
    expect(parts("4520.5", 1, 1)).toEqual(["4,52", "0.5", ""]);
    expect(parts("23.45678", 5, 3)).toEqual(["23.4", "56", "78"]);
  });

  it("fills up with zeros, and pads to pips past the decimals", () => {
    expect(parts("1.085", 5)).toEqual(["1.08", "50", "0"]);
    expect(parts(1.1, 5)).toEqual(["1.10", "00", "0"]);
    expect(parts("1.1", 1, 2)).toEqual(["1.", "10", ""]);
  });

  it("never rounds and never drops a digit", () => {
    expect(parts("1.085129", 5)).toEqual(["1.08", "51", "29"]);
    expect(writePrice("1.0851200", { decimals: 5, locale: L })).toMatchObject({ rest: "2", tooLong: false });
    expect(writePrice("1.085129", { decimals: 5, locale: L })!.tooLong).toBe(true);
    // Past what a JavaScript number holds.
    expect(writePrice("9007199254740993.12345", { decimals: 5, locale: L })!.text).toBe("9,007,199,254,740,993.12345");
    expect(writePrice(1e-7, { decimals: 5, locale: L })!.text).toBe("0.0000001");
  });

  it("has fewer digits than two to enlarge", () => {
    expect(parts("5", 0, 0)).toEqual(["", "5", ""]);
    expect(parts("-5.2", 1, 1)).toEqual(["\u2212", "5.2", ""]);
  });

  it("writes the locale's marks, digits and minus, and the parts are the text", () => {
    for (const locale of ["en-GB", "de-DE", "de-CH", "fr-FR", "en-IN", "ar-EG", "fa-IR", "he-IL"]) {
      for (const value of ["1234567.08512", "-1.08512"]) {
        const p = writePrice(value, { decimals: 5, locale })!;
        expect(p.lead + p.pips + p.rest, locale).toBe(p.text);
        expect([...p.pips], locale).toHaveLength(2);
        expect([...p.rest], locale).toHaveLength(1);
        expect(p.text).not.toContain("-");
      }
    }
    expect(writePrice("1234.08512", { decimals: 5, locale: "de-DE" })!.text).toBe("1.234,08512");
    expect(writePrice("-1.08512", { decimals: 5, locale: L })!.text).toBe("\u22121.08512");
  });

  it("is null for what is no number", () => {
    for (const value of ["", "abc", "1,085", NaN, Infinity, "1.2.3"]) expect(writePrice(value, { decimals: 5, locale: L })).toBeNull();
  });
});
