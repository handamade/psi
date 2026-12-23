import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ChartFrame } from "./ChartFrame";

const base = { label: "Spending", titleAs: "span" as const, empty: false, words: { emptyLabel: "No data", chartTabLabel: "Chart", tableTabLabel: "Table", viewLabel: (label: string) => `${label}: view` }, table: <p>the table</p> };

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
  it("follows a controlled view, and only reports a click", async () => {
    const onViewChange = vi.fn();
    const { rerender } = render(<ChartFrame {...base} view="chart" onViewChange={onViewChange}><p>the plot</p></ChartFrame>);
    await userEvent.click(screen.getByRole("tab", { name: "Table" }));
    expect(onViewChange.mock.calls).toEqual([["table"]]);
    expect(screen.getByText("the plot")).toBeVisible();
    rerender(<ChartFrame {...base} view="table"><p>the plot</p></ChartFrame>);
    expect(screen.getByText("the table")).toBeVisible();
    expect(screen.getByText("the plot")).not.toBeVisible();
  });
  it("does not render the table while it is hidden, and brings it up to date as it is shown (D187)", async () => {
    const drawn = vi.fn();
    const Rows = ({ price }: { price: number }) => {
      drawn(price);
      return <p>{price}</p>;
    };
    const chart = (price: number) => <ChartFrame {...base} table={<Rows price={price} />}><p>the plot</p></ChartFrame>;
    const { rerender } = render(chart(1));
    rerender(chart(2));
    rerender(chart(3));
    expect(drawn.mock.calls.flat()).toEqual([1]);
    await userEvent.click(screen.getByRole("tab", { name: "Table" }));
    expect(drawn).toHaveBeenLastCalledWith(3);
    rerender(chart(4));
    expect(screen.getByText("4")).toBeVisible();
  });
});
