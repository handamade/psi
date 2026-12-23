import { describe, expect, it } from "vitest";
import { cellAt, column, headerLabel, isMissing, isNumeric, numberAt, partialSuffix } from "./columns";
import { DEFAULT_PARTIAL_LABELS, type TypedTable } from "../types";

const data: TypedTable = {
  columns: [{ key: "month", kind: "time" }, { key: "total_spend", kind: "money", currency: "EUR" }],
  rows: [{ month: "2026-01", total_spend: 100 }, { month: "2026-02", total_spend: null }, { month: "2026-03", total_spend: 5 }],
  partial: { rows: [0, 2], current: 2 },
};

describe("columns", () => {
  it("finds a column or throws naming it", () => {
    expect(column(data, "month").kind).toBe("time");
    expect(() => column(data, "nope")).toThrow(/"nope"/);
  });
  it("throws for a money column without a currency when it is looked up, whatever its cells hold", () => {
    const blank: TypedTable = { columns: [{ key: "spend", kind: "money" }], rows: [{ spend: null }] };
    expect(() => column(blank, "spend")).toThrow(/money column "spend" has no currency/);
  });
  it("reads numbers and missing cells", () => {
    expect(numberAt(data.rows[0]!, "total_spend")).toBe(100);
    expect(isMissing(data.rows[1]!, "total_spend")).toBe(true);
    expect(isNumeric(data.columns[1]!)).toBe(true);
  });
  it("labels a column from the caller or its key", () => {
    expect(headerLabel(data.columns[1]!, {})).toBe("Total spend");
    expect(headerLabel(data.columns[1]!, { total_spend: "Spend" })).toBe("Spend");
  });
  it("puts a camelCase key in sentence case, and leaves capitals of its own (D187)", () => {
    const named = (key: string) => headerLabel({ key, kind: "count" }, {});
    expect(named("lastYear")).toBe("Last year");
    expect(named("lastYearTotal")).toBe("Last year total");
    expect(named("eurUSD")).toBe("Eur USD");
    expect(named("usdRate2Day")).toBe("Usd rate2 day");
    expect(named("kWh")).toBe("KWh");
    expect(named("PnL")).toBe("PnL");
    expect(named("EUR")).toBe("EUR");
    expect(named("net_PnL")).toBe("Net PnL");
    expect(named("rent")).toBe("Rent");
  });
  it("does not read what every JavaScript object has (D187)", () => {
    const c = { key: "constructor", kind: "count" } as const;
    expect(headerLabel(c, {})).toBe("Constructor");
    expect(isMissing({}, "constructor")).toBe(true);
    expect(cellAt({}, "toString")).toBeUndefined();
  });
  it("reads a decimal in a string, and nothing else that is not a finite number (D187)", () => {
    expect(numberAt({ v: "1.0845" }, "v")).toBe(1.0845);
    for (const v of ["n/a", "", "0x10", NaN, Infinity, -Infinity, null]) expect(isMissing({ v }, "v")).toBe(true);
  });
  it("suffixes partial rows", () => {
    expect(partialSuffix(data, 2, DEFAULT_PARTIAL_LABELS)).toBe(" (so far)");
    expect(partialSuffix(data, 0, DEFAULT_PARTIAL_LABELS)).toBe(" (part)");
    expect(partialSuffix(data, 1, DEFAULT_PARTIAL_LABELS)).toBe("");
  });
});
