import { render } from "@testing-library/react";
import { createRef, type ReactElement, type Ref } from "react";
import { describe, expect, it } from "vitest";
import { BarChart, CandlestickChart, ChartTable, LineChart, Sparkline, Stat, type TypedTable } from "./index";

const data: TypedTable = {
  columns: [{ key: "month", kind: "label" }, { key: "spot", kind: "count" }],
  rows: [{ month: "Jan", spot: 1 }, { month: "Feb", spot: 2 }],
};

const cases: Array<[name: string, element: string, draw: (ref: Ref<never>) => ReactElement]> = [
  ["BarChart", "figure", (ref) => <BarChart ref={ref} data={data} label="Volume" x="month" series={["spot"]} />],
  ["LineChart", "figure", (ref) => <LineChart ref={ref} data={data} label="Volume" x="month" series={["spot"]} />],
  ["CandlestickChart", "figure", (ref) => <CandlestickChart ref={ref} data={data} label="Price" x="month" open="spot" high="spot" low="spot" close="spot" />],
  ["Sparkline", "svg", (ref) => <Sparkline ref={ref} data={data} label="Volume" x="month" y="spot" />],
  ["Sparkline with nothing to draw", "svg", (ref) => <Sparkline ref={ref} data={{ ...data, rows: [] }} label="Volume" x="month" y="spot" />],
  ["Stat", "[role=group]", (ref) => <Stat ref={ref} data={data} label="Spot" field="spot" />],
  ["ChartTable", "table", (ref) => <ChartTable ref={ref} data={data} label="Volume" />],
];

describe("ref (D208)", () => {
  it.each(cases)("%s gives its root element", (_name, selector, draw) => {
    const ref = createRef<never>();
    const { container, unmount } = render(draw(ref));
    const element = container.querySelector(selector);
    expect(element).not.toBeNull();
    expect(ref.current).toBe(element);
    unmount();
    expect(ref.current).toBeNull();
  });
});
