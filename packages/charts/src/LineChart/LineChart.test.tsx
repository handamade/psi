import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PsiProvider } from "@handamade/psi-react";
import { monthlySpend, sevenSeries, singleWithCompare } from "../fixtures";
import type { Column, TypedTable } from "../types";
import { LineChart, type LineChartProps } from "./LineChart";

afterEach(() => vi.restoreAllMocks());

const plotOf = () => screen.getByRole("group", { name: /Spending\. Use the arrow keys/ });
const region = () => document.querySelector('[aria-live="polite"]')!;
const hits = () => Array.from(document.querySelectorAll("rect.hit"));
const num = (el: Element, attr: string) => Number(el.getAttribute(attr));

const spend: LineChartProps = { data: monthlySpend, label: "Spending", x: "month", series: ["rent", "food", "travel"], locale: "en", width: 640 };
const six: LineChartProps = { data: sevenSeries, label: "Spending", x: "week", series: ["a", "b", "c", "d", "e", "f"], locale: "en", width: 640 };

describe("LineChart", () => {
  it("heads its table with the caller's name for `x`, and for a series (D239)", async () => {
    render(<LineChart {...spend} labels={{ month: "Billing month", rent: "Flat" }} />);
    await userEvent.click(screen.getByRole("tab", { name: "Table" }));
    expect(screen.getAllByRole("columnheader").map((h) => h.textContent)).toEqual(["Billing month", "Flat", "Food", "Travel"]);
  });

  it("draws one line per series, in order, each with its slot", () => {
    render(<LineChart {...spend} />);
    const lines = Array.from(document.querySelectorAll("path.line.stroke"));
    expect(lines).toHaveLength(3);
    expect(lines.map((l) => (["s1", "s2", "s3"] as const).find((s) => l.classList.contains(s)))).toEqual(["s1", "s2", "s3"]);
  });

  it("marks each series' last present point with its own shape; series 6 is a hollow ring", () => {
    render(<LineChart {...six} />);
    const markers = Array.from(document.querySelectorAll("path[data-shape]"));
    expect(markers.map((m) => m.getAttribute("data-shape"))).toEqual(["circle", "square", "triangle", "diamond", "cross", "ring"]);
    markers.slice(0, 5).forEach((m) => expect(m).not.toHaveClass("hollow"));
    expect(markers[5]).toHaveClass("hollow", "stroke", "s6");
  });

  it("labels the line ends directly when there is room, and then draws no legend", () => {
    render(<LineChart {...spend} />);
    const labels = Array.from(document.querySelectorAll("text.directLabel"));
    expect(labels.map((l) => l.textContent)).toEqual(["Rent", "Food", "Travel"]);
    expect(document.querySelector("ul")).toBeNull();
    // spread: neighbours are at least 16px apart
    const ys = labels.map((l) => num(l, "y")).sort((a, b) => a - b);
    expect(ys[1]! - ys[0]!).toBeGreaterThanOrEqual(16 - 1e-9);
    expect(ys[2]! - ys[1]!).toBeGreaterThanOrEqual(16 - 1e-9);
  });

  it("falls back to a legend with line keys when the plot is narrow", () => {
    render(<LineChart {...spend} width={260} />);
    expect(document.querySelectorAll("text.directLabel")).toHaveLength(0);
    const items = within(screen.getByRole("figure")).getAllByRole("listitem");
    expect(items.map((li) => li.textContent)).toEqual(["Rent", "Food", "Travel"]);
    items.forEach((li) => expect(li.querySelector("svg.key line.line")).not.toBeNull());
  });

  it("falls back to a legend when the labels cannot be spread", () => {
    render(<LineChart {...spend} height={60} />);
    expect(document.querySelectorAll("text.directLabel")).toHaveLength(0);
    expect(within(screen.getByRole("figure")).getAllByRole("listitem")).toHaveLength(3);
  });

  it("falls back to a legend when a label is too long for the margin", () => {
    render(<LineChart {...spend} labels={{ rent: "Rent and everything else you pay each month" }} />);
    expect(document.querySelectorAll("text.directLabel")).toHaveLength(0);
    expect(within(screen.getByRole("figure")).getAllByRole("listitem")).toHaveLength(3);
  });

  it("a single series has no direct label and no legend", () => {
    render(<LineChart {...spend} series={["rent"]} />);
    expect(document.querySelectorAll("text.directLabel")).toHaveLength(0);
    expect(document.querySelector("ul")).toBeNull();
  });

  it("draws the comparison dashed and muted", () => {
    render(<LineChart data={singleWithCompare} label="Spending" x="month" series={["spend"]} compare="previous" locale="en" width={640} />);
    const lines = Array.from(document.querySelectorAll("path.line.stroke"));
    expect(lines).toHaveLength(2);
    expect(lines[0]).toHaveClass("s1");
    expect(lines[0]).not.toHaveClass("dashed");
    expect(lines[1]).toHaveClass("dashed", "muted");
    expect(Array.from(document.querySelectorAll("text.directLabel")).map((l) => l.textContent)).toEqual(["Spend", "Previous"]);
  });

  it("stops the solid line before a partial point and joins it with a dashed connector", () => {
    render(<LineChart {...spend} />);
    const rent = document.querySelector("path.line.s1")!;
    // Jan to May: one subpath of five points, never reaching June
    const d = rent.getAttribute("d")!;
    expect(d.match(/M/g)).toHaveLength(1);
    expect(d.match(/L/g)).toHaveLength(4);
    const connectors = Array.from(document.querySelectorAll("line.line.dashed.s1"));
    expect(connectors).toHaveLength(1);
    // the connector ends where May's point is (its start) and runs on to June
    const lastSolid = d.match(/L([\d.]+),([\d.]+)$/)!;
    expect(num(connectors[0]!, "x1")).toBeCloseTo(Number(lastSolid[1]));
    expect(num(connectors[0]!, "y1")).toBeCloseTo(Number(lastSolid[2]));
    expect(num(connectors[0]!, "x2")).toBeGreaterThan(num(connectors[0]!, "x1"));
    // the last marker is hollow
    const marker = document.querySelector('path[data-shape="circle"]')!;
    expect(marker).toHaveClass("hollow", "stroke", "s1");
    expect(marker).not.toHaveClass("fill");
  });

  it("a missing value leaves a gap: the path restarts", () => {
    render(<LineChart {...spend} />);
    const travel = document.querySelector("path.line.s3")!;
    expect(travel.getAttribute("d")!.match(/M/g)).toHaveLength(2);
    // April is null, so no connector spans it
    const connectors = Array.from(document.querySelectorAll("line.line.dashed.s3"));
    expect(connectors).toHaveLength(1);
  });

  const lonely = (rows: (number | null)[], partial?: number[]) => ({
    data: {
      columns: [{ key: "week", kind: "time" as const, grain: "week" as const }, { key: "a", kind: "count" as const }],
      rows: rows.map((a, i) => ({ week: `2026-03-${String(2 + i * 7).padStart(2, "0")}`, a })),
      partial: partial ? { rows: partial } : undefined,
    },
    label: "Spending", x: "week", series: ["a"], locale: "en", width: 640,
  });

  it("an isolated partial point keeps a hollow marker", () => {
    render(<LineChart {...lonely([4, null, 6, null, 8], [2])} />);
    const markers = Array.from(document.querySelectorAll("path[data-shape]"));
    // row 2 (isolated, partial) and row 4 (the end), plus row 0 (isolated)
    expect(markers).toHaveLength(3);
    const hollow = markers.filter((m) => m.classList.contains("hollow"));
    expect(hollow).toHaveLength(1);
    expect(markers.filter((m) => !m.classList.contains("hollow"))).toHaveLength(2);
  });

  it("an isolated point that is not partial keeps a filled marker, and the end is not drawn twice", () => {
    render(<LineChart {...lonely([4, null, 6, 7])} />);
    const markers = Array.from(document.querySelectorAll("path[data-shape]"));
    expect(markers).toHaveLength(2);
    markers.forEach((m) => expect(m).toHaveClass("marker", "fill"));
    const xs = markers.map((m) => m.getAttribute("d"));
    expect(new Set(xs).size).toBe(2);
  });

  it("a lone series point that is both the end and isolated gets one marker", () => {
    render(<LineChart {...lonely([4, null, 6])} />);
    expect(document.querySelectorAll("path[data-shape]")).toHaveLength(2);
  });

  it("reads each category on a key move, without a total", async () => {
    render(<LineChart {...spend} />);
    plotOf().focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(region().textContent).toBe("Jan 2026: Rent €900.00, Food €320.00, Travel €0.00");
    await userEvent.keyboard("{End}");
    expect(region().textContent).toBe("Jun 2026 (so far): Rent €900.00, Food €180.00, Travel €80.00");
    // the markers follow the active category, and a crosshair appears
    expect(document.querySelectorAll("path[data-shape]")).toHaveLength(3);
    expect(document.querySelector("line.crosshair")).not.toBeNull();
  });

  it("announce={false} leaves out the live region, and onAnnounce takes each line (D180)", async () => {
    const onAnnounce = vi.fn();
    render(<LineChart {...spend} announce={false} onAnnounce={onAnnounce} />);
    expect(region()).toBeNull();
    fireEvent.pointerEnter(hits()[2]!);
    expect(onAnnounce).not.toHaveBeenCalled();
    plotOf().focus();
    await userEvent.keyboard("{Home}");
    expect(onAnnounce.mock.calls).toEqual([[expect.stringMatching(/^Jan 2026: Rent €900\.00/)]]);
  });

  it("under a PsiProvider the provider speaks the line (D180)", async () => {
    const onAnnounce = vi.fn();
    render(<PsiProvider announce={false} onAnnounce={onAnnounce}><LineChart {...spend} /></PsiProvider>);
    expect(region()).toBeNull();
    plotOf().focus();
    await userEvent.keyboard("{Home}");
    expect(onAnnounce.mock.calls).toEqual([[expect.stringMatching(/^Jan 2026: Rent €900\.00/), { politeness: "polite" }]]);
  });

  it("a pointer move shows the tooltip but announces nothing", () => {
    render(<LineChart {...spend} />);
    fireEvent.pointerEnter(hits()[2]!);
    const tip = document.querySelector('[data-placement="top"]')!;
    expect(tip).toHaveTextContent("Mar 2026");
    expect(tip).toHaveTextContent("€600.00");
    expect(region().textContent).toBe("");
    expect(document.querySelectorAll("path[data-shape]")).toHaveLength(3);
  });

  it("a hit rectangle covers each category, edge to edge", () => {
    render(<LineChart {...spend} />);
    const rects = hits();
    expect(rects).toHaveLength(6);
    expect(num(rects[0]!, "x")).toBeCloseTo(0);
    for (let k = 0; k < rects.length - 1; k++) expect(num(rects[k]!, "x") + num(rects[k]!, "width")).toBeCloseTo(num(rects[k + 1]!, "x"));
  });

  it("is one tab stop named by the label and the key help", () => {
    render(<LineChart {...spend} />);
    expect(plotOf()).toHaveAttribute("tabindex", "0");
    expect(plotOf().querySelectorAll("[tabindex]")).toHaveLength(0);
  });

  it("warns that a comparison needs exactly one series", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    render(<LineChart {...spend} series={["rent", "food"]} compare="travel" />);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0]![0]).toMatch(/needs exactly one series/);
  });

  it("shows the empty label when there are no rows", () => {
    render(<LineChart {...spend} data={{ ...monthlySpend, rows: [], partial: undefined }} />);
    expect(screen.getByText("No data")).toBeInTheDocument();
  });

  it("draws Other muted after the series, and Escape clears the point", async () => {
    render(<LineChart {...spend} other="other" />);
    const lines = Array.from(document.querySelectorAll("path.line.stroke"));
    expect(lines).toHaveLength(4);
    expect(lines[3]).toHaveClass("muted");
    expect(lines[3]).not.toHaveClass("dashed");
    plotOf().focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(document.querySelector("line.crosshair")).not.toBeNull();
    await userEvent.keyboard("{Escape}");
    expect(document.querySelector("line.crosshair")).toBeNull();
  });

  it("draws a seventh series muted, and warns", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    render(<LineChart {...six} series={["a", "b", "c", "d", "e", "f", "g"]} />);
    expect(Array.from(document.querySelectorAll("path.line.stroke")).at(-1)).toHaveClass("muted");
    expect(warn.mock.calls.flat()).toEqual([expect.stringContaining('past the sixth ("g")')]);
  });

  const minutes = (values: (number | string | null)[], extra: Partial<Column> = {}): TypedTable => ({
    columns: [{ key: "at", kind: "time", grain: "minute" }, { key: "eurusd", kind: "rate", decimals: 5, ...extra }],
    rows: values.map((eurusd, i) => ({ at: new Date(Date.UTC(2026, 2, 2, 9, i)).toISOString(), eurusd })),
  });
  const fx = (values: (number | string | null)[], more: Partial<LineChartProps> = {}, extra: Partial<Column> = {}) => (
    <LineChart data={minutes(values, extra)} label="Spending" x="at" series={["eurusd"]} locale="en-GB" width={640} {...more} />
  );
  const ticks = () => Array.from(document.querySelectorAll("text.tick[text-anchor=end]")).map((t) => t.textContent);

  it("a rate's axis fits its data, with no zero line; valueRange turns it round (D187)", () => {
    const { rerender } = render(fx([1.0842, 1.0848, 1.0853]));
    expect(ticks()).toEqual(["1.0842", "1.0844", "1.0846", "1.0848", "1.0850", "1.0852"]);
    expect(document.querySelector("line.baseline")).toBeNull();
    rerender(fx([1.0842, 1.0848, 1.0853], { valueRange: "zero" }));
    expect(ticks()[0]).toBe("0.0");
    expect(document.querySelector("line.baseline")).not.toBeNull();
  });

  it("other kinds still start at zero unless asked (D187)", () => {
    const { rerender } = render(<LineChart {...spend} />);
    expect(ticks()[0]).toBe("€0");
    rerender(<LineChart {...spend} series={["rent"]} valueRange="data" />);
    expect(ticks()).not.toContain("€0");
  });

  it("labels a chart by the minute on round times, and reads each one whole (D187)", async () => {
    render(fx(Array.from({ length: 60 }, (_, i) => 1.08 + i / 10000)));
    const axis = Array.from(document.querySelectorAll("text.tick[text-anchor=middle]")).map((t) => t.textContent);
    expect(axis).toEqual(["09:00", "09:10", "09:20", "09:30", "09:40", "09:50"]);
    plotOf().focus();
    await userEvent.keyboard("{ArrowRight}{ArrowRight}");
    expect(region().textContent).toBe("2 Mar 2026, 09:01: Eurusd 1.08010");
  });

  it("new data under a point a key chose changes the tooltip and says nothing; the next key speaks (D187)", async () => {
    const onAnnounce = vi.fn();
    const { rerender } = render(fx([1.0842, 1.0848], { announce: false, onAnnounce }));
    plotOf().focus();
    await userEvent.keyboard("{End}");
    rerender(fx([1.0842, 1.0849], { announce: false, onAnnounce }));
    rerender(fx([1.0842, 1.085], { announce: false, onAnnounce }));
    expect(document.querySelector('[data-placement]')).toHaveTextContent("1.08500");
    expect(onAnnounce).toHaveBeenCalledTimes(1);
    await userEvent.keyboard("{End}");
    expect(onAnnounce.mock.calls.flat()).toEqual(["2 Mar 2026, 09:01: Eurusd 1.08480", "2 Mar 2026, 09:01: Eurusd 1.08500"]);
  });

  it("a point with no value keeps its tooltip inside the plot when zero is out of range (D187)", async () => {
    render(fx([1.0842, null, 1.0853]));
    fireEvent.pointerEnter(hits()[1]!);
    const top = parseFloat(document.querySelector<HTMLElement>("[data-placement]")!.style.top);
    expect(top).toBeGreaterThanOrEqual(0);
    expect(top).toBeLessThanOrEqual(240);
  });

  it("a value that is not finite is a gap, and a decimal in a string is a value (D187)", () => {
    render(fx(["1.0842", NaN, 1.0853, Infinity, "1.0850"]));
    expect(document.querySelector("path.line")!.getAttribute("d")!.match(/M/g)).toHaveLength(3);
    expect(document.body.innerHTML).not.toMatch(/NaN|Infinity/);
  });

  it("makes room for wide value labels (D187)", () => {
    const start = () => Number(/translate\(([\d.]+),/.exec(document.querySelector("svg.svg > g")!.getAttribute("transform")!)![1]);
    const { rerender } = render(<LineChart {...spend} />);
    expect(start()).toBe(56);
    rerender(fx([6743250, 6743290], { valueRange: "data" }, { kind: "money", currency: "EUR", decimals: undefined }));
    expect(ticks()[0]).toMatch(/^€67,432\.\d\d$/);
    expect(start()).toBeGreaterThan(56);
  });

  it("lines that end apart use the legend: a label at the edge would be far from its line (D187)", () => {
    const data = { ...monthlySpend, rows: monthlySpend.rows.map((r, i) => (i > 3 ? { ...r, food: null } : r)) };
    render(<LineChart {...spend} data={data} />);
    expect(document.querySelectorAll("text.directLabel")).toHaveLength(0);
    expect(within(screen.getByRole("figure")).getAllByRole("listitem")).toHaveLength(3);
  });

  it("an incomplete row of a comparison is dotted, since the line is dashed already (D187)", () => {
    render(<LineChart data={{ ...singleWithCompare, partial: { rows: [3], current: 3 } }} label="Spending" x="month" series={["spend"]} compare="previous" locale="en" width={640} />);
    expect(document.querySelectorAll("line.line.dotted.muted")).toHaveLength(1);
    expect(document.querySelectorAll("line.line.dashed.s1")).toHaveLength(1);
    expect(document.querySelectorAll("line.line.dashed.muted")).toHaveLength(0);
  });

  it("the legend is a list by role, which Safari needs without bullets (D187)", () => {
    render(<LineChart {...spend} width={260} />);
    expect(document.querySelector("ul")).toHaveAttribute("role", "list");
  });

  it("takes its words and formats from the provider, and its own props win (D187)", () => {
    const words = { charts: { chartTabLabel: "Diagramm", tableTabLabel: "Tabelle", keysLabel: "Pfeiltasten.", otherLabel: "Übrige", viewLabel: (label: string) => `Ansicht: ${label}`, partialLabels: { current: "bisher", other: "teils" } } };
    render(<PsiProvider words={words} formats={{ locale: "de" }}><LineChart {...spend} other="other" locale={undefined} tableTabLabel="Daten" /></PsiProvider>);
    expect(screen.getByRole("tablist", { name: "Ansicht: Spending" })).toBeInTheDocument();
    expect(screen.getAllByRole("tab").map((t) => t.textContent)).toEqual(["Diagramm", "Daten"]);
    expect(screen.getByRole("group", { name: "Spending. Pfeiltasten." })).toBeInTheDocument();
    expect(screen.getAllByText("Übrige").length).toBeGreaterThan(0);
    expect(screen.getByText("Juni 2026 (bisher)")).toBeInTheDocument();
    expect(ticks()[1]!.replace(/\u00a0/g, " ")).toBe("200 €");
  });
});
