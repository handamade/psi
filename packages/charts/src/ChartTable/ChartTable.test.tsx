import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { monthlySpend } from "../fixtures";
import { ChartTable } from "./ChartTable";

describe("ChartTable", () => {
  it("renders a table captioned by the label", () => {
    render(<ChartTable data={monthlySpend} label="Spending" locale="en" />);
    expect(screen.getByRole("table", { name: "Spending" })).toBeInTheDocument();
  });
  it("names headers from labels, or the key", () => {
    render(<ChartTable data={monthlySpend} label="Spending" locale="en" labels={{ rent: "Rent and bills" }} />);
    expect(screen.getByRole("columnheader", { name: "Rent and bills" })).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "Food" })).toBeInTheDocument();
  });
  it("formats money cells", () => {
    render(<ChartTable data={monthlySpend} label="Spending" locale="en" />);
    expect(screen.getAllByText("€900.00").length).toBe(6);
  });
  it("makes the first column the row header, and marks a partial row", () => {
    render(<ChartTable data={monthlySpend} label="Spending" locale="en" />);
    const heads = screen.getAllByRole("rowheader");
    expect(heads).toHaveLength(6);
    expect(heads[5]!.textContent).toMatch(/\(so far\)$/);
    expect(heads[0]!.textContent).not.toMatch(/\(/);
  });
  it("keys limits the columns", () => {
    render(<ChartTable data={monthlySpend} label="Spending" locale="en" keys={["month", "rent"]} />);
    expect(screen.getAllByRole("columnheader")).toHaveLength(2);
  });
  it("reads a null cell as a dash", () => {
    render(<ChartTable data={monthlySpend} label="Spending" locale="en" keys={["month", "travel"]} />);
    expect(screen.getByText("—")).toBeInTheDocument();
  });
  it("ends numbers of every kind at the end of their column, and starts text (D187)", () => {
    const data = {
      columns: [{ key: "pair", kind: "label" as const }, { key: "at", kind: "time" as const }, { key: "bid", kind: "rate" as const }, { key: "size", kind: "count" as const }, { key: "change", kind: "percent" as const }, { key: "value", kind: "money" as const, currency: "EUR" }],
      rows: [{ pair: "EUR/USD", at: "2026-03-02T09:30", bid: 1.0845, size: 2, change: 0.4, value: 1 }],
    };
    render(<ChartTable data={data} label="Prices" locale="en-GB" />);
    const numeric = (el: Element) => el.hasAttribute("data-numeric");
    expect(screen.getAllByRole("columnheader").map(numeric)).toEqual([false, false, true, true, true, true]);
    expect([screen.getByRole("rowheader"), ...screen.getAllByRole("cell")].map(numeric)).toEqual([false, false, true, true, true, true]);
    expect(screen.getByText("2 Mar 2026, 09:30")).toBeInTheDocument();
  });
  it("prints an en dash for a value that is not finite or readable, and names a bad time once (D187)", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const data = { columns: [{ key: "at", kind: "time" as const }, { key: "n", kind: "count" as const }], rows: [{ at: "nine", n: NaN }] };
    render(<ChartTable data={data} label="Prices" locale="en" />);
    expect(screen.getAllByText("–")).toHaveLength(2);
    expect(warn.mock.calls.flat()).toEqual([expect.stringContaining('"nine" in time column "at"')]);
    warn.mockRestore();
  });
  it("formats a partial row's own time before its word", () => {
    const data = { columns: [{ key: "at", kind: "time" as const, grain: "hour" as const }], rows: [{ at: "2026-03-02T09:00" }], partial: { rows: [0], current: 0 } };
    render(<ChartTable data={data} label="Prices" locale="en-GB" />);
    expect(screen.getByRole("rowheader")).toHaveTextContent("2 Mar 2026, 09:00 (so far)");
  });
});
