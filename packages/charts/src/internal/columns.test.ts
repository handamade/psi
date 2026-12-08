import { describe, expect, it } from "vitest";
import { column, headerLabel, isMissing, isNumeric, numberAt, partialSuffix } from "./columns";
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
  it("suffixes partial rows", () => {
    expect(partialSuffix(data, 2, DEFAULT_PARTIAL_LABELS)).toBe(" (so far)");
    expect(partialSuffix(data, 0, DEFAULT_PARTIAL_LABELS)).toBe(" (part)");
    expect(partialSuffix(data, 1, DEFAULT_PARTIAL_LABELS)).toBe("");
  });
});
