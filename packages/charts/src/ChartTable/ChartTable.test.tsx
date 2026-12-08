import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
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
});
