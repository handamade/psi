import { StrictMode } from "react";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PsiProvider } from "@handamade/psi-react";
import { monthlySpend, negativeFlows, pathBox, sevenSeries, singleWithCompare } from "../fixtures";

import { BarChart, type BarChartProps } from "./BarChart";

afterEach(() => vi.restoreAllMocks());

const plotOf = () => screen.getByRole("group", { name: /Spending\. Use the arrow keys/ });
const region = () => document.querySelector('[aria-live="polite"]')!;
const hits = () => Array.from(document.querySelectorAll("rect.hit"));
const paths = (cls: string) => Array.from(document.querySelectorAll(`path.${cls.split(" ").join(".")}`));
const num = (el: Element, attr: string) => Number(el.getAttribute(attr));

const spend: BarChartProps = { data: monthlySpend, label: "Spending", x: "month", series: ["rent", "food", "travel"], other: "other", locale: "en", width: 480 };

describe("BarChart", () => {
  it("grouped: draws a bar per present value, one class per series, nothing for null", () => {
    render(<BarChart {...spend} />);
    // June is partial, so its bars are outlined, not filled: 5 filled rent and food bars
    expect(paths("fill s1")).toHaveLength(5);
    expect(paths("fill s2")).toHaveLength(5);
    // travel: null in April draws nothing, and so does 0 in January (no height); June is outlined
    expect(paths("fill s3")).toHaveLength(3);
    expect(document.querySelectorAll('path[data-series="travel"]')).toHaveLength(4);
  });

  it("stacked: only the outermost segment is rounded, and neighbours leave 2px", () => {
    render(<BarChart {...spend} layout="stacked" />);
    const first = hits()[0]!.parentElement!;
    const segs = Array.from(first.querySelectorAll("path"));
    // Jan: rent, food, (travel 0 has no segment), other
    expect(segs.map((s) => s.getAttribute("data-series"))).toEqual(["rent", "food", "other"]);
    expect(segs.map((s) => s.getAttribute("data-outermost"))).toEqual(["false", "false", "true"]);
    // Radius 0 draws a degenerate corner: a Q whose control point is its end point.
    const degenerate = (el: Element) => /Q([\d.]+),([\d.]+) \1,\2/.test(el.getAttribute("d")!);
    expect(segs.map(degenerate)).toEqual([true, true, false]);
    const [rent, food, other] = segs;
    // vertical: later segments sit higher
    expect(pathBox(food!).bottom).toBeCloseTo(pathBox(rent!).top - 2);
    expect(pathBox(other!).bottom).toBeCloseTo(pathBox(food!).top - 2);
  });

  it("stacked: negative segments sit below the baseline, positive ones above", () => {
    render(<BarChart data={negativeFlows} label="Spending" x="month" series={["income", "refunds", "fees"]} layout="stacked" locale="en" width={480} />);
    const baseline = num(document.querySelector("line.baseline")!, "y1");
    const row = hits()[0]!.parentElement!;
    const get = (k: string) => row.querySelector(`path[data-series="${k}"]`)!;
    expect(pathBox(get("income")).bottom).toBeLessThanOrEqual(baseline);
    expect(pathBox(get("refunds")).top).toBeGreaterThanOrEqual(baseline);
    // fees stack below refunds, with a 2px gap
    expect(pathBox(get("fees")).top).toBeCloseTo(pathBox(get("refunds")).bottom + 2);
    // the outermost negative segment rounds its lower end (a top-rounded bar starts "M x,y V")
    expect(get("fees").getAttribute("d")).toMatch(/^M[\d.]+,[\d.]+H[\d.]+V[\d.]+Q/);
    expect(get("income").getAttribute("d")).toMatch(/^M[\d.]+,[\d.]+V[\d.]+Q/);
  });

  it("grouped: a negative bar hangs from the baseline and rounds its lower end", () => {
    render(<BarChart data={negativeFlows} label="Spending" x="month" series={["income", "refunds"]} locale="en" width={480} />);
    const baseline = num(document.querySelector("line.baseline")!, "y1");
    const refund = document.querySelector('path[data-series="refunds"]')!;
    expect(pathBox(refund).top).toBeCloseTo(baseline);
    expect(pathBox(refund).bottom).toBeGreaterThan(baseline);
    // rounded at the lower end: the path starts on the baseline edge and curves back at the bottom
    expect(refund.getAttribute("d")).toMatch(/^M[\d.]+,[\d.]+H[\d.]+V[\d.]+Q/);
    const income = document.querySelector('path[data-series="income"]')!;
    expect(pathBox(income).bottom).toBeCloseTo(baseline);
  });

  it("reads each category on a key move, in the live region", async () => {
    render(<BarChart {...spend} />);
    plotOf().focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(region().textContent).toBe("Jan 2026: Rent €900.00, Food €320.00, Travel €0.00, Other €40.00");
    await userEvent.keyboard("{End}");
    expect(region().textContent).toBe("Jun 2026 (so far): Rent €900.00, Food €180.00, Travel €80.00, Other €45.00");
  });

  it("stacked: the readout and tooltip end with the total", async () => {
    render(<BarChart {...spend} layout="stacked" totalLabel="sum" />);
    plotOf().focus();
    await userEvent.keyboard("{End}");
    expect(region().textContent).toBe("Jun 2026 (so far): Rent €900.00, Food €180.00, Travel €80.00, Other €45.00, sum €1,205.00");
    expect(document.querySelector('[data-placement="top"]')).toHaveTextContent("€1,205.00sum");
  });

  it("is one tab stop named by the label and the key help", () => {
    render(<BarChart {...spend} />);
    const plot = plotOf();
    expect(plot).toHaveAttribute("tabindex", "0");
    expect(plot).toHaveAccessibleName("Spending. Use the arrow keys to read values.");
    expect(plot.querySelectorAll("[tabindex]")).toHaveLength(0);
  });

  it("announce={false} leaves out the live region, and onAnnounce takes each line (D180)", async () => {
    const onAnnounce = vi.fn();
    render(<BarChart {...spend} announce={false} onAnnounce={onAnnounce} />);
    expect(region()).toBeNull();
    fireEvent.pointerEnter(hits()[2]!);
    expect(onAnnounce).not.toHaveBeenCalled();
    plotOf().focus();
    await userEvent.keyboard("{Home}");
    expect(onAnnounce.mock.calls).toEqual([[expect.stringMatching(/^Jan 2026: Rent €900\.00/)]]);
  });

  it("under a PsiProvider the provider speaks the line (D180)", async () => {
    const onAnnounce = vi.fn();
    render(<PsiProvider announce={false} onAnnounce={onAnnounce}><BarChart {...spend} /></PsiProvider>);
    expect(region()).toBeNull();
    plotOf().focus();
    await userEvent.keyboard("{Home}");
    expect(onAnnounce.mock.calls).toEqual([[expect.stringMatching(/^Jan 2026: Rent €900\.00/), { politeness: "polite" }]]);
  });

  it("a pointer move shows the tooltip but announces nothing", () => {
    render(<BarChart {...spend} />);
    fireEvent.pointerEnter(hits()[2]!);
    const tip = document.querySelector('[data-placement="top"]')!;
    expect(tip).toHaveTextContent("Mar 2026");
    expect(tip).toHaveTextContent("€600.00");
    expect(region().textContent).toBe("");
  });

  it("Escape clears the tooltip", async () => {
    render(<BarChart {...spend} />);
    plotOf().focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(document.querySelector('[data-placement="top"]')).not.toBeNull();
    await userEvent.keyboard("{Escape}");
    expect(document.querySelector('[data-placement="top"]')).toBeNull();
    expect(region().textContent).toBe("");
  });

  it("blur clears the tooltip", async () => {
    render(<BarChart {...spend} />);
    plotOf().focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(document.querySelector('[data-placement="top"]')).not.toBeNull();
    act(() => plotOf().blur());
    expect(document.querySelector('[data-placement="top"]')).toBeNull();
  });

  it("a mouse leaving the plot clears the point it chose", () => {
    render(<BarChart {...spend} />);
    fireEvent.pointerEnter(hits()[0]!, { pointerType: "mouse" });
    expect(document.querySelector('[data-placement="top"]')).not.toBeNull();
    fireEvent.pointerLeave(plotOf(), { pointerType: "mouse" });
    expect(document.querySelector('[data-placement="top"]')).toBeNull();
  });

  it("a touch ending keeps the tapped point: pointerleave follows pointerup on touch", () => {
    render(<BarChart {...spend} />);
    fireEvent.pointerEnter(hits()[1]!, { pointerType: "touch" });
    fireEvent.pointerLeave(plotOf(), { pointerType: "touch" });
    expect(document.querySelector('[data-placement="top"]')).not.toBeNull();
  });

  it("a mouse leaving the plot keeps a point chosen by key", async () => {
    render(<BarChart {...spend} />);
    plotOf().focus();
    await userEvent.keyboard("{ArrowRight}");
    fireEvent.pointerLeave(plotOf(), { pointerType: "mouse" });
    expect(document.querySelector('[data-placement="top"]')).not.toBeNull();
    expect(region().textContent).not.toBe("");
  });

  it("warns once about a seventh series and draws it muted", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    render(<BarChart data={sevenSeries} label="Spending" x="week" series={["a", "b", "c", "d", "e", "f", "g"]} locale="en" width={480} />);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0]![0]).toMatch(/"g"/);
    const sevenths = document.querySelectorAll('path[data-series="g"]');
    expect(sevenths).toHaveLength(3);
    sevenths.forEach((p) => expect(p).toHaveClass("muted"));
    expect(document.querySelector('path[data-series="f"]')).toHaveClass("s6");
  });

  it("grouped compare: the comparison is a hollow muted bar and the legend has two keys", () => {
    render(<BarChart data={singleWithCompare} label="Spending" x="month" series={["spend"]} compare="previous" locale="en" width={480} />);
    const compare = document.querySelectorAll('path[data-series="previous"]');
    expect(compare).toHaveLength(4);
    compare.forEach((p) => {
      expect(p).toHaveClass("hollow");
      expect(p).toHaveClass("stroke");
      expect(p).toHaveClass("muted");
    });
    expect(within(screen.getByRole("figure")).getAllByRole("listitem")).toHaveLength(2);
  });

  it("stacked compare: warns and draws no muted bars", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    render(<BarChart data={singleWithCompare} label="Spending" x="month" series={["spend"]} compare="previous" layout="stacked" locale="en" width={480} />);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0]![0]).toMatch(/not drawn in a stacked chart/);
    expect(document.querySelectorAll("path.muted")).toHaveLength(0);
    expect(document.querySelectorAll('path[data-series="previous"]')).toHaveLength(0);
  });

  it("draws the partial row hollow, in the series colour", () => {
    render(<BarChart {...spend} />);
    const last = Array.from(hits()[5]!.parentElement!.querySelectorAll("path"));
    expect(last.length).toBeGreaterThan(0);
    last.forEach((p) => {
      expect(p).toHaveClass("hollow", "stroke");
      expect(p).not.toHaveClass("fill");
    });
    expect(last[0]).toHaveClass("s1");
    expect(last[1]).toHaveClass("s2");
  });

  it("hollow bars are inset by the half stroke: the gap stays 2px and nothing crosses the baseline", () => {
    render(<BarChart {...spend} layout="stacked" />);
    const baseline = num(document.querySelector("line.baseline")!, "y1");
    const segs = Array.from(hits()[5]!.parentElement!.querySelectorAll("path"));
    segs.forEach((p) => expect(p).toHaveClass("hollow"));
    expect(segs.map((p) => p.getAttribute("data-series"))).toEqual(["rent", "food", "travel", "other"]);
    // outer edge of the stroke: 1px beyond the path
    const top = (p: Element) => pathBox(p).top - 1;
    const bottom = (p: Element) => pathBox(p).bottom + 1;
    const [rent, food, travel, other] = segs as Element[] as [Element, Element, Element, Element];
    expect(top(rent) - bottom(food)).toBeCloseTo(2);
    expect(top(food) - bottom(travel)).toBeCloseTo(2);
    expect(top(travel) - bottom(other)).toBeCloseTo(2);
    expect(bottom(rent)).toBeCloseTo(baseline);
  });

  it("grouped hollow bars keep the 2px between neighbours and stop at the baseline", () => {
    render(<BarChart {...spend} />);
    const baseline = num(document.querySelector("line.baseline")!, "y1");
    const paths5 = Array.from(hits()[5]!.parentElement!.querySelectorAll("path"));
    paths5.forEach((p) => expect(pathBox(p).bottom + 1).toBeCloseTo(baseline));
    for (let k = 0; k < paths5.length - 1; k++) {
      expect(pathBox(paths5[k + 1]!).left - 1 - (pathBox(paths5[k]!).right + 1)).toBeCloseTo(2);
    }
  });

  it("switches to a table with a caption and the series columns", async () => {
    render(<BarChart {...spend} />);
    await userEvent.click(screen.getByRole("tab", { name: "Table" }));
    const table = screen.getByRole("table", { name: "Spending" });
    expect(within(table).getAllByRole("columnheader").map((h) => h.textContent)).toEqual(["Month", "Rent", "Food", "Travel", "Other"]);
  });

  it("horizontal: category labels end-anchored, ArrowDown moves to the next category", async () => {
    render(<BarChart {...spend} orientation="horizontal" />);
    const labels = Array.from(document.querySelectorAll("text.tick")).filter((t) => t.textContent === "Jan");
    expect(labels).toHaveLength(1);
    expect(labels[0]).toHaveAttribute("text-anchor", "end");
    plotOf().focus();
    await userEvent.keyboard("{ArrowDown}{ArrowDown}");
    expect(region().textContent).toMatch(/^Feb 2026:/);
  });

  it("horizontal: times written by the chart have room for their text (D187)", () => {
    const data = { columns: [{ key: "at", kind: "time" as const }, { key: "n", kind: "count" as const }], rows: [{ at: Date.UTC(2026, 2, 12, 10), n: 3 }] };
    render(<BarChart data={data} label="Orders" x="at" series={["n"]} orientation="horizontal" locale="en-US" width={480} />);
    const start = Number(/translate\((\d+)/.exec(document.querySelector("svg g")!.getAttribute("transform")!)![1]);
    expect(start).toBeGreaterThan(120);
  });

  it("horizontal: the tooltip sits at the middle of the bar's row", () => {
    render(<BarChart {...spend} orientation="horizontal" />);
    fireEvent.pointerEnter(hits()[1]!);
    const tip = document.querySelector<HTMLElement>('[data-placement="top"]')!;
    const rowY = num(hits()[1]!, "y") + num(hits()[1]!, "height") / 2;
    expect(parseFloat(tip.style.top)).toBeCloseTo(8 + rowY);
  });

  it("legend: stacked vertical lists the series top first, grouped in order", () => {
    const names = () => within(screen.getByRole("figure")).getAllByRole("listitem").map((li) => li.textContent);
    const { unmount } = render(<BarChart {...spend} layout="stacked" />);
    expect(names()).toEqual(["Other", "Travel", "Food", "Rent"]);
    unmount();
    render(<BarChart {...spend} />);
    expect(names()).toEqual(["Rent", "Food", "Travel", "Other"]);
  });

  it("shows the empty text without a plot", () => {
    render(<BarChart {...spend} data={{ ...monthlySpend, rows: [], partial: undefined }} />);
    expect(screen.getByText("No data")).toBeInTheDocument();
    expect(screen.queryByRole("group")).toBeNull();
  });

  it("the first and last bar answer the pointer from the plot's edge, and no two hit areas overlap (D187)", () => {
    for (const orientation of ["vertical", "horizontal"] as const) {
      const { unmount } = render(<BarChart {...spend} orientation={orientation} />);
      const [start, size] = orientation === "vertical" ? ["x", "width"] as const : ["y", "height"] as const;
      const boxes = hits().map((h) => ({ from: num(h, start), to: num(h, start) + num(h, size) }));
      expect(boxes[0]!.from).toBe(0);
      expect(boxes.at(-1)!.to).toBeCloseTo(num(document.querySelector("line.grid")!, orientation === "vertical" ? "x2" : "y2"));
      for (let k = 1; k < boxes.length; k++) expect(boxes[k]!.from).toBeCloseTo(boxes[k - 1]!.to);
      unmount();
    }
  });

  it("horizontal: bars run right from the baseline and round that end; negative ones run left", () => {
    render(<BarChart data={negativeFlows} label="Spending" x="month" series={["income", "refunds"]} orientation="horizontal" locale="en" width={480} />);
    const baseline = num(document.querySelector("line.baseline")!, "x1");
    const income = document.querySelector('path[data-series="income"]')!;
    const refund = document.querySelector('path[data-series="refunds"]')!;
    expect(pathBox(income).left).toBeCloseTo(baseline);
    expect(income.getAttribute("d")).toMatch(/^M[\d.]+,[\d.]+H[\d.]+Q/);
    expect(pathBox(refund).right).toBeCloseTo(baseline);
    expect(refund.getAttribute("d")).toMatch(/^M[\d.]+,[\d.]+V[\d.]+H[\d.]+Q/);
    // grouped: the second series sits below the first
    expect(pathBox(refund).top).toBeCloseTo(pathBox(income).bottom + 2);
  });

  const counts = (rows: Record<string, number | string | null>[], keys: string[], partial?: number[]) => ({
    columns: [{ key: "k", kind: "label" as const }, ...keys.map((key) => ({ key, kind: "count" as const }))],
    rows: rows.map((r, i) => ({ k: `r${i}`, ...r })),
    ...(partial ? { partial: { rows: partial } } : {}),
  });

  it("an all-negative stack hangs from zero, its lowest segment rounded", () => {
    render(<BarChart data={counts([{ a: -4, b: -6 }], ["a", "b"])} label="Spending" x="k" series={["a", "b"]} layout="stacked" locale="en" width={480} />);
    const baseline = num(document.querySelector("line.baseline")!, "y1");
    const [a, b] = ["a", "b"].map((key) => document.querySelector(`path[data-series="${key}"]`)!);
    expect(baseline).toBe(0);
    expect(pathBox(a!).top).toBeCloseTo(baseline);
    expect(pathBox(b!).top).toBeCloseTo(pathBox(a!).bottom + 2);
    expect(b!.getAttribute("data-outermost")).toBe("true");
  });

  it("all zero: no bars, and an axis from 0 to 1", () => {
    render(<BarChart data={counts([{ a: 0 }, { a: 0 }], ["a"])} label="Spending" x="k" series={["a"]} locale="en" width={480} />);
    expect(document.querySelectorAll("path[data-series]")).toHaveLength(0);
    expect(Array.from(document.querySelectorAll("text.tick")).map((t) => t.textContent)).toEqual(["0", "1", "r0", "r1"]);
  });

  it("a thin stacked segment and a thin outline are still drawn (D187)", () => {
    const { unmount } = render(<BarChart data={counts([{ a: 1000, b: 2, c: 1000 }], ["a", "b", "c"])} label="Spending" x="k" series={["a", "b", "c"]} layout="stacked" locale="en" width={480} />);
    const thin = pathBox(document.querySelector('path[data-series="b"]')!);
    expect(thin.bottom - thin.top).toBeGreaterThan(0);
    expect(thin.bottom - thin.top).toBeLessThanOrEqual(1);
    unmount();
    render(<BarChart data={counts([{ a: 1000 }, { a: 5 }], ["a"], [1])} label="Spending" x="k" series={["a"]} locale="en" width={480} />);
    const outline = hits()[1]!.parentElement!.querySelector("path")!;
    expect(outline).toHaveClass("fill", "s1");
    expect(outline).not.toHaveClass("hollow");
  });

  it("many bars in a narrow band stay inside it (D187)", () => {
    const keys = ["a", "b", "c", "d", "e", "f"];
    const rows = Array.from({ length: 80 }, () => Object.fromEntries(keys.map((key) => [key, 5])));
    render(<BarChart data={counts(rows, keys)} label="Spending" x="k" series={keys} locale="en" width={480} />);
    const groups = hits().map((h) => Array.from(h.parentElement!.querySelectorAll("path")).map(pathBox));
    for (let k = 1; k < groups.length; k++) expect(groups[k]![0]!.left).toBeGreaterThanOrEqual(groups[k - 1]!.at(-1)!.right);
  });

  it("a rate still starts at zero", () => {
    const rates = { columns: [{ key: "k", kind: "label" as const }, { key: "eurusd", kind: "rate" as const }], rows: [{ k: "a", eurusd: 1.08 }, { k: "b", eurusd: 1.09 }] };
    render(<BarChart data={rates} label="Spending" x="k" series={["eurusd"]} locale="en" width={480} />);
    expect(Array.from(document.querySelectorAll("text.tick")).map((t) => t.textContent)).toContain("0.0");
  });

  it("several grouped series with a comparison: it is left out, warned about, and kept in the table", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    render(<BarChart data={singleWithCompare} label="Spending" x="month" series={["spend", "spend"]} compare="previous" locale="en" width={480} />);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("needs exactly one series"));
    expect(document.querySelectorAll('path[data-series="previous"]')).toHaveLength(0);
    expect(screen.getAllByText("Previous").length).toBeGreaterThan(0);
  });

  it("a value that is not finite is a gap, out of the total, and an en dash in the table (D187)", async () => {
    render(<BarChart data={counts([{ a: NaN, b: 3 }, { a: Infinity, b: "4" }], ["a", "b"])} label="Spending" x="k" series={["a", "b"]} layout="stacked" locale="en" width={480} />);
    plotOf().focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(region().textContent).toBe("r0: B 3, total 3");
    expect(document.querySelectorAll('path[data-series="a"]')).toHaveLength(0);
    expect(document.querySelectorAll('path[data-series="b"]')).toHaveLength(2);
    expect(document.body.innerHTML).not.toMatch(/NaN|Infinity/);
    expect(screen.getAllByText("–")).toHaveLength(2);
  });

  it("names two currencies on one axis, once, in StrictMode too (D187)", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const data = { columns: [{ key: "k", kind: "label" as const }, { key: "a", kind: "money" as const, currency: "EUR" }, { key: "b", kind: "money" as const, currency: "USD" }], rows: [{ k: "x", a: 100, b: 200 }] };
    const chart = (rows = data.rows) => <StrictMode><BarChart data={{ ...data, rows }} label="Spending" x="k" series={["a", "b"]} locale="en" width={480} /></StrictMode>;
    const { rerender } = render(chart());
    rerender(chart([{ k: "x", a: 101, b: 200 }]));
    expect(warn.mock.calls.map(([line]) => line)).toEqual([expect.stringContaining('"a" (EUR) and "b" (USD) share one value axis')]);
  });
});
