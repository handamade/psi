import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PsiProvider } from "@handamade/psi-react";
import { monthlySpend, negativeFlows, sevenSeries, singleWithCompare } from "../fixtures";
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
    expect(num(food!, "data-y") + num(food!, "data-h")).toBeCloseTo(num(rent!, "data-y") - 2);
    expect(num(other!, "data-y") + num(other!, "data-h")).toBeCloseTo(num(food!, "data-y") - 2);
  });

  it("stacked: negative segments sit below the baseline, positive ones above", () => {
    render(<BarChart data={negativeFlows} label="Spending" x="month" series={["income", "refunds", "fees"]} layout="stacked" locale="en" width={480} />);
    const baseline = num(document.querySelector("line.baseline")!, "y1");
    const row = hits()[0]!.parentElement!;
    const get = (k: string) => row.querySelector(`path[data-series="${k}"]`)!;
    expect(num(get("income"), "data-y") + num(get("income"), "data-h")).toBeLessThanOrEqual(baseline);
    expect(num(get("refunds"), "data-y")).toBeGreaterThanOrEqual(baseline);
    // fees stack below refunds, with a 2px gap
    expect(num(get("fees"), "data-y")).toBeCloseTo(num(get("refunds"), "data-y") + num(get("refunds"), "data-h") + 2);
    // the outermost negative segment rounds its lower end (a top-rounded bar starts "M x,y V")
    expect(get("fees").getAttribute("d")).toMatch(/^M[\d.]+,[\d.]+H[\d.]+V[\d.]+Q/);
    expect(get("income").getAttribute("d")).toMatch(/^M[\d.]+,[\d.]+V[\d.]+Q/);
  });

  it("grouped: a negative bar hangs from the baseline and rounds its lower end", () => {
    render(<BarChart data={negativeFlows} label="Spending" x="month" series={["income", "refunds"]} locale="en" width={480} />);
    const baseline = num(document.querySelector("line.baseline")!, "y1");
    const refund = document.querySelector('path[data-series="refunds"]')!;
    expect(num(refund, "data-y")).toBeCloseTo(baseline);
    expect(num(refund, "data-h")).toBeGreaterThan(0);
    // rounded at the lower end: the path starts on the baseline edge and curves back at the bottom
    expect(refund.getAttribute("d")).toMatch(/^M[\d.]+,[\d.]+H[\d.]+V[\d.]+Q/);
    const income = document.querySelector('path[data-series="income"]')!;
    expect(num(income, "data-y") + num(income, "data-h")).toBeCloseTo(baseline);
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
    // outer edge of the stroke: 1px beyond data-y and data-h
    const top = (p: Element) => num(p, "data-y") - 1;
    const bottom = (p: Element) => num(p, "data-y") + num(p, "data-h") + 1;
    const [rent, food, travel, other] = segs as [Element, Element, Element, Element];
    expect(top(rent) - bottom(food)).toBeCloseTo(2);
    expect(top(food) - bottom(travel)).toBeCloseTo(2);
    expect(top(travel) - bottom(other)).toBeCloseTo(2);
    expect(bottom(rent)).toBeCloseTo(baseline);
  });

  it("grouped hollow bars keep the 2px between neighbours and stop at the baseline", () => {
    render(<BarChart {...spend} />);
    const baseline = num(document.querySelector("line.baseline")!, "y1");
    const paths5 = Array.from(hits()[5]!.parentElement!.querySelectorAll("path"));
    paths5.forEach((p) => expect(num(p, "data-y") + num(p, "data-h") + 1).toBeCloseTo(baseline));
    // the x extent of each path, from the "x,y" points in its d
    const extent = (p: Element) => {
      const xs = Array.from(p.getAttribute("d")!.matchAll(/([\d.]+),[\d.]+/g)).map((m) => Number(m[1]));
      return [Math.min(...xs), Math.max(...xs)] as const;
    };
    for (let k = 0; k < paths5.length - 1; k++) {
      expect(extent(paths5[k + 1]!)[0] - 1 - (extent(paths5[k]!)[1] + 1)).toBeCloseTo(2);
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

  it("horizontal: the tooltip sits at the middle of the bar's row", () => {
    render(<BarChart {...spend} orientation="horizontal" />);
    fireEvent.pointerEnter(hits()[0]!);
    const tip = document.querySelector<HTMLElement>('[data-placement="top"]')!;
    const rowY = num(hits()[0]!, "y") + num(hits()[0]!, "height") / 2;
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
});
