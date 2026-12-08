import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ChartFrame } from "./ChartFrame";

const base = { label: "Spending", titleAs: "span" as const, empty: false, emptyLabel: "No data", chartTabLabel: "Chart", tableTabLabel: "Table", table: <p>the table</p> };

describe("ChartFrame", () => {
  it("is a figure named by its title, with a Chart/Table switch", () => {
    render(<ChartFrame {...base}><p>the plot</p></ChartFrame>);
    expect(screen.getByRole("figure", { name: "Spending" })).toBeInTheDocument();
    expect(screen.getByRole("tablist", { name: "Spending: view" })).toBeInTheDocument();
    expect(screen.getByText("the plot")).toBeVisible();
  });
  it("switches to the table, uncontrolled, and reports it", async () => {
    const onViewChange = vi.fn();
    render(<ChartFrame {...base} onViewChange={onViewChange}><p>the plot</p></ChartFrame>);
    await userEvent.click(screen.getByRole("tab", { name: "Table" }));
    expect(onViewChange).toHaveBeenCalledWith("table");
    expect(screen.getByText("the table")).toBeVisible();
  });
  it("renders a heading when asked", () => {
    render(<ChartFrame {...base} titleAs="h3"><p /></ChartFrame>);
    expect(screen.getByRole("heading", { level: 3, name: "Spending" })).toBeInTheDocument();
  });
  it("shows the empty text and no switch when empty", () => {
    render(<ChartFrame {...base} empty><p /></ChartFrame>);
    expect(screen.getByText("No data")).toBeInTheDocument();
    expect(screen.queryByRole("tablist")).toBeNull();
  });
});
