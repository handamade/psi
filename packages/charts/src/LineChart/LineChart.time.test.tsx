import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BarChart } from "../BarChart/BarChart";
import { ChartTable } from "../ChartTable/ChartTable";
import { monthlySpend, nightsAndWeekends, pathBox, singleWithCompare, thousandRates, tradingHours, tradingWeek, tradingWeekClosed, weekends, yearOfDays } from "../fixtures";
import { Sparkline } from "../Sparkline/Sparkline";
import type { ChartProps, TypedTable } from "../types";
import { LineChart } from "./LineChart";

afterEach(() => vi.restoreAllMocks());

const week: ChartProps = { data: tradingWeek, label: "Price", x: "at", series: ["price"], locale: "en-GB", width: 640 };
const all = (selector: string) => Array.from(document.querySelectorAll(selector));
/** The stretches of a chart's first line: one per M. */
const stretches = () => (document.querySelector("path.line")!.getAttribute("d")!.match(/M/g) ?? []).length;
const ticks = () => all('text[text-anchor="middle"]').map((t) => t.textContent);
const spoken = () => document.querySelector('[aria-live="polite"]')!.textContent;
const warned = () => vi.spyOn(console, "warn").mockImplementation(() => {});

describe('spacing="time" (D214)', () => {
  it("breaks the line at each night, the weekend and the missing hour; evenly spaced it is one line", () => {
    const { rerender } = render(<LineChart {...week} />);
    expect(stretches()).toBe(1);
    rerender(<LineChart {...week} spacing="time" />);
    expect(stretches()).toBe(6);
    expect(all("[data-psi-chart-cut]")).toHaveLength(0);
    expect(ticks()).toContain("8 Mar");
  });
  it("cuts closed hours out and marks each cut, and keeps the hour nobody named open", () => {
    render(<LineChart {...week} spacing="time" closed={tradingWeekClosed} />);
    expect(all("[data-psi-chart-cut]")).toHaveLength(4);
    expect(stretches()).toBe(6);
    expect(ticks().filter((t) => t!.includes("Mar"))).toEqual(["6 Mar", "9 Mar", "10 Mar", "11 Mar", "12 Mar"]);
  });
  it("draws the marks of the cuts on the category axis, under the lowest value", () => {
    render(<LineChart {...week} spacing="time" closed={tradingWeekClosed} />);
    const y = Number(/^M[\d.]+,([\d.]+)/.exec(all("[data-psi-chart-cut]")[0]!.getAttribute("d")!)![1]) - 4;
    expect(y).toBeCloseTo(Math.max(...all("line.grid").map((l) => Number(l.getAttribute("y1")))));
  });
  it("gives a row alone between two gaps its marker, and does not dash an incomplete row across a gap", () => {
    const rows = [9, 10, 13, 16, 17].map((h, i) => ({ t: Date.UTC(2026, 2, 2, h), v: 10 + i }));
    const data: TypedTable = { columns: [{ key: "t", kind: "time", grain: "hour" }, { key: "v", kind: "count" }], rows, partial: { rows: [3] } };
    // Steps of 1, 3, 3 and 1 hours: the usual one is 1.
    render(<LineChart data={data} label="Load" x="t" series={["v"]} spacing="time" locale="en-GB" width={480} />);
    expect(all("path[data-shape]")).toHaveLength(2);
    expect(all("line.dashed")).toHaveLength(1);
  });
  it("does not draw a row without a readable time, and still reads it", async () => {
    warned();
    const rows = tradingWeek.rows.slice(0, 5).map((r, i) => (i === 2 ? { ...r, at: "soon" } : r));
    render(<LineChart {...week} data={{ ...tradingWeek, rows }} spacing="time" />);
    expect(stretches()).toBe(2);
    await userEvent.tab();
    await userEvent.tab();
    screen.getByRole("group", { name: /^Price\./ }).focus();
    await userEvent.keyboard("{Home}{ArrowRight}{ArrowRight}");
    expect(spoken()).toMatch(/^–: Price £/);
    expect(all("path[data-shape]")).toHaveLength(0);
  });
  it("breaks a comparison where it breaks its series", () => {
    warned();
    render(<LineChart {...week} series={["price"]} compare="volume" spacing="time" closed={tradingWeekClosed} />);
    const parts = all("path.line, path.compare").map((p) => (p.getAttribute("d")!.match(/M/g) ?? []).length);
    expect(parts).toEqual([6, 6]);
  });
  it("covers the plot with hit areas, side by side", () => {
    render(<LineChart {...week} spacing="time" closed={tradingWeekClosed} />);
    const edges = all("rect.hit").map((r) => [Number(r.getAttribute("x")), Number(r.getAttribute("x")) + Number(r.getAttribute("width"))]);
    expect(edges[0]![0]).toBe(0);
    for (let i = 1; i < edges.length; i++) expect(edges[i]![0]).toBeCloseTo(edges[i - 1]![1]!);
    expect(edges.at(-1)![1]).toBeCloseTo(Number(document.querySelector("line.grid")!.getAttribute("x2")));
  });
});

describe('BarChart spacing="time" (D214)', () => {
  const volume: ChartProps = { ...week, label: "Volume", series: ["volume"] };
  const boxes = () => all('path[data-series="volume"]').map(pathBox);
  it("draws bars of one width, apart, with the night between them", () => {
    render(<BarChart {...volume} spacing="time" closed={tradingWeekClosed} />);
    const bars = boxes();
    expect(bars).toHaveLength(tradingWeek.rows.length);
    const widths = bars.map((b) => b.right - b.left);
    for (const width of widths) expect(width).toBeCloseTo(widths[0]!);
    for (let i = 1; i < bars.length; i++) expect(bars[i]!.left).toBeGreaterThanOrEqual(bars[i - 1]!.right);
    expect(bars[9]!.left - bars[8]!.right).toBeGreaterThan(16);
    expect(all("[data-psi-chart-cut]")).toHaveLength(4);
  });
  it("stands over the same hours as a line of the same width", () => {
    // Hidden axis labels of equal width: the same series in both.
    const { unmount } = render(<BarChart {...volume} spacing="time" />);
    const bars = all("rect.hit").map((r) => Number(r.getAttribute("x")));
    const barPlot = Number(document.querySelector("line.grid")!.getAttribute("x2"));
    unmount();
    render(<LineChart {...volume} spacing="time" />);
    const linePlot = Number(document.querySelector("line.grid")!.getAttribute("x2"));
    all("rect.hit").forEach((r, i) => expect(Number(r.getAttribute("x")) / linePlot).toBeCloseTo(bars[i]! / barPlot));
  });
  it("does not draw a bar for a row without a readable time, and still reads it", async () => {
    warned();
    const rows = tradingWeek.rows.slice(0, 5).map((r, i) => (i === 2 ? { ...r, at: "soon" } : r));
    render(<BarChart {...volume} data={{ ...tradingWeek, rows }} spacing="time" />);
    expect(boxes()).toHaveLength(4);
    screen.getByRole("group", { name: /^Volume\./ }).focus();
    await userEvent.keyboard("{Home}{ArrowRight}{ArrowRight}");
    expect(spoken()).toMatch(/^–: Volume /);
  });
  it("stacks its series, with the rest as other, over the same hours", () => {
    const kinds = ["a", "b", "c"].map((key) => ({ key, kind: "count" as const }));
    const rows = [8, 9, 10, 14, 15].map((h) => ({ at: Date.UTC(2026, 2, 2, h), a: 3, b: 2, c: 1 }));
    const data: TypedTable = { columns: [{ key: "at", kind: "time", grain: "hour" }, ...kinds], rows };
    const props = { data, label: "Orders", x: "at", series: ["a", "b"], other: "c", layout: "stacked" as const, locale: "en-GB", width: 640 };
    const { container } = render(<BarChart {...props} spacing="time" />);
    const bars = Array.from(container.querySelectorAll("path[data-series]"));
    expect(bars).toHaveLength(15);
    // Three bars of each hour, on one another; four hours between 10:00 and 14:00.
    const lefts = [...new Set(bars.map((b) => Math.round(pathBox(b).left)))].sort((p, q) => p - q);
    expect(lefts).toHaveLength(5);
    expect((lefts[3]! - lefts[2]!) / (lefts[1]! - lefts[0]!)).toBeCloseTo(4, 0);
  });
  it("stays even when horizontal, and says so", () => {
    const warn = warned();
    render(<BarChart {...volume} orientation="horizontal" spacing="time" />);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('spacing="time" is for a vertical BarChart'));
    expect(boxes()).toHaveLength(tradingWeek.rows.length);
  });
});

describe('days, with spacing="time" (D224)', () => {
  const days: ChartProps = { data: { ...yearOfDays, rows: yearOfDays.rows.slice(0, 30) }, label: "Price", x: "at", series: ["close"], locale: "en-GB", width: 640 };
  it("break a line at each weekend, and run on where the weekends are left out", () => {
    const { rerender } = render(<LineChart {...days} spacing="time" />);
    expect(stretches()).toBe(7);
    rerender(<LineChart {...days} spacing="time" closed={weekends} />);
    expect(stretches()).toBe(1);
    expect(all("[data-psi-chart-cut]")).toHaveLength(0);
  });
  it("draw a chart whose only empty days are weekends like an evenly spaced one, but for the labels", () => {
    const line = () => document.querySelector("path.line")!.getAttribute("d")!.match(/[\d.]+/g)!.map(Number);
    const { rerender } = render(<LineChart {...days} />);
    const even = line();
    rerender(<LineChart {...days} spacing="time" closed={weekends} />);
    line().forEach((n, i) => expect(n).toBeCloseTo(even[i]!, 3));
  });
  it("stand bars of one width side by side over a weekend that is left out", () => {
    render(<BarChart {...days} data={{ ...days.data, rows: days.data.rows.slice(0, 10) }} spacing="time" closed={weekends} />);
    const bars = all('path[data-series="close"]').map(pathBox);
    const gaps = bars.slice(1).map((b, i) => b.left - bars[i]!.right);
    for (const gap of gaps) expect(gap).toBeCloseTo(gaps[0]!, 3);
  });
  it("cut the nights of a line from a weekly timetable", () => {
    render(<LineChart {...days} data={tradingHours} spacing="time" closed={nightsAndWeekends} />);
    expect(stretches()).toBe(4);
    expect(all("[data-psi-chart-cut]")).toHaveLength(3);
  });
});

describe("what the option cannot do (D214)", () => {
  it("draws months evenly, as without it, and warns once", () => {
    const props = { data: monthlySpend, label: "Spending", x: "month", series: ["rent"], locale: "en", width: 480 };
    const { container, unmount } = render(<LineChart {...props} />);
    const plain = container.querySelector("svg.svg")!.innerHTML;
    unmount();
    const warn = warned();
    const again = render(<LineChart {...props} spacing="time" />);
    expect(again.container.querySelector("svg.svg")!.innerHTML).toBe(plain);
    again.rerender(<LineChart {...props} spacing="time" />);
    expect(warn).toHaveBeenCalledTimes(1);
  });
  it("warns about closed hours without a time axis", () => {
    const warn = warned();
    render(<LineChart {...week} closed={tradingWeekClosed} />);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('does nothing without spacing="time"'));
    expect(all("[data-psi-chart-cut]")).toHaveLength(0);
  });
});

describe("the time zone's name (D214)", () => {
  it("is in the tooltip, the spoken line and the table, and not on the axis", async () => {
    render(<LineChart {...week} spacing="time" />);
    screen.getByRole("group", { name: /^Price\./ }).focus();
    await userEvent.keyboard("{Home}");
    expect(spoken()).toMatch(/^6 Mar 2026, 08:00 GMT: Price £/);
    expect(document.querySelector("[data-placement]")).toHaveTextContent("6 Mar 2026, 08:00 GMT");
    expect(ticks().join()).not.toContain("GMT");
    await userEvent.click(screen.getByRole("tab", { name: "Table" }));
    expect(within(screen.getByRole("table")).getAllByRole("rowheader")[0]).toHaveTextContent("6 Mar 2026, 08:00 GMT");
  });
  it("is in ChartTable and in a Sparkline's name", () => {
    render(<ChartTable data={tradingWeek} label="Prices" locale="en-GB" />);
    expect(screen.getAllByRole("rowheader")[0]).toHaveTextContent("6 Mar 2026, 08:00 GMT");
    render(<Sparkline data={tradingWeek} label="Price" x="at" y="price" locale="en-GB" />);
    expect(screen.getByRole("img", { name: /in 6 Mar 2026, 08:00 GMT to .* in 12 Mar 2026, 16:00 GMT$/ })).toBeInTheDocument();
  });
});

describe("a long chart (D214)", () => {
  const long: ChartProps = { data: thousandRates, label: "Rate", x: "at", series: ["eurusd"], locale: "en-GB", width: 640 };
  it("says in its name how to take larger steps, and Shift takes them", async () => {
    render(<LineChart {...long} />);
    screen.getByRole("group", { name: "Rate. Use the arrow keys to read values, with Shift for larger steps." }).focus();
    await userEvent.keyboard("{Home}{Shift>}{ArrowRight}{/Shift}");
    expect(spoken()).toMatch(/^2 Mar 2026, 05:50: /);
  });
  it("keeps the app's own words, and a short chart keeps its name", () => {
    render(<LineChart {...long} keysLabel="Flèches pour lire." />);
    expect(screen.getByRole("group", { name: "Rate. Flèches pour lire." })).toBeInTheDocument();
    render(<LineChart data={singleWithCompare} label="Short" x="month" series={["spend"]} locale="en" width={480} />);
    expect(screen.getByRole("group", { name: "Short. Use the arrow keys to read values." })).toBeInTheDocument();
  });
});
