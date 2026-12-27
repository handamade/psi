import { PsiProvider } from "@handamade/psi-react";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { candleShapes, fiveMinutes, monthlySpend, nightsAndWeekends, pathBox, tradingHours, weekends, yearOfDays } from "../fixtures";
import type { TypedTable } from "../types";
import { CandlestickChart, type CandlestickChartProps } from "./CandlestickChart";

afterEach(() => vi.restoreAllMocks());

const shapes: CandlestickChartProps = { data: candleShapes, label: "Price", x: "at", locale: "en-GB", width: 480 };
const five: CandlestickChartProps = { ...shapes, data: fiveMinutes, label: "EUR/USD", width: 300, height: 180 };
const all = (selector: string) => Array.from(document.querySelectorAll(selector));
const candles = () => all("path[data-move]");
const spoken = () => plot().querySelector('[aria-live="polite"]')!.textContent;
const tip = () => document.querySelector("[data-placement]");
const warned = () => vi.spyOn(console, "warn").mockImplementation(() => {});
const plot = () => screen.getByRole("group", { name: /Use the arrow keys/ });
const read = async (keys: string) => {
  plot().focus();
  await userEvent.keyboard(keys);
};

describe("the candles (D224)", () => {
  it("are hollow for a rise, filled for a fall and a dash for neither, and a row without prices has none", () => {
    render(<CandlestickChart {...shapes} />);
    expect(candles().map((c) => c.getAttribute("data-move"))).toEqual(["up", "down", "up", "down", "same", "same", "up", "down"]);
    expect(candles().map((c) => c.getAttribute("class"))).toEqual(["candle up", "candle down", "candle up", "candle down", "candle same", "candle same", "candle up", "candle down"]);
  });
  it("draw nothing for a row that lacks one price, and the table and the tooltip have the rest", async () => {
    const rows = candleShapes.rows.map((r, i) => (i === 1 ? { ...r, close: null } : r));
    render(<CandlestickChart {...shapes} data={{ ...candleShapes, rows }} />);
    expect(candles()).toHaveLength(7);
    await read("{Home}{ArrowRight}");
    expect(spoken()).toBe("3 Mar 2026: Open 104.00, High 105.00, Low 97.00");
    expect(tip()).not.toHaveTextContent("Close");
  });
  it("fit the axis to the prices, not to zero", () => {
    render(<CandlestickChart {...five} />);
    const ticks = all('text[text-anchor="end"]').map((t) => Number(t.textContent));
    expect(Math.min(...ticks)).toBeGreaterThan(1.08);
    expect(Math.max(...ticks)).toBeLessThan(1.09);
  });
  it("stand side by side, 60 of them in a tile 300px wide", () => {
    render(<CandlestickChart {...five} />);
    // The stroke adds half a pixel on each side of a body; a dash is as long as it is written.
    const boxes = candles().map((c) => {
      const stroke = c.getAttribute("data-move") === "same" ? 0 : 0.5;
      const { left, right } = pathBox(c);
      return { left: left - stroke, right: right + stroke };
    });
    expect(boxes).toHaveLength(60);
    for (let i = 1; i < boxes.length; i++) expect(boxes[i]!.left - boxes[i - 1]!.right).toBeGreaterThanOrEqual(1);
    expect(boxes.at(-1)!.right).toBeLessThanOrEqual(300 - 56);
  });
  it("become lines, then one range in one colour with a warning, as they run out of room", () => {
    const warn = warned();
    const { rerender } = render(<CandlestickChart {...shapes} data={yearOfDays} width={640} />);
    expect(candles().every((c) => !c.getAttribute("d")!.includes("Z"))).toBe(true);
    expect(candles().some((c) => c.classList.contains("down"))).toBe(true);
    expect(warn).not.toHaveBeenCalled();
    rerender(<CandlestickChart {...shapes} data={yearOfDays} width={300} />);
    expect(candles()).toHaveLength(yearOfDays.rows.length);
    expect(candles().every((c) => c.getAttribute("class") === "candle same")).toBe(true);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("have less than 2px each"));
  });
  it("cover a price outside its own low and high, with a warning that names the row", () => {
    const warn = warned();
    const rows = candleShapes.rows.map((r, i) => (i === 2 ? { ...r, high: 90 } : r));
    render(<CandlestickChart {...shapes} data={{ ...candleShapes, rows }} />);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("row 2 opens or closes outside its own low and high"));
    expect(candles()).toHaveLength(8);
  });
  it("read other columns when they are named", async () => {
    const rename: Record<string, string> = { open: "o", high: "h", low: "l", close: "c" };
    const data: TypedTable = {
      columns: candleShapes.columns.map((c) => ({ ...c, key: rename[c.key] ?? c.key })),
      rows: candleShapes.rows.map((r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [rename[k] ?? k, v]))),
    };
    render(<CandlestickChart {...shapes} data={data} open="o" high="h" low="l" close="c" />);
    expect(candles()).toHaveLength(8);
    await read("{Home}");
    expect(spoken()).toBe("2 Mar 2026: Up, Open 100.00, High 106.00, Low 98.00, Close 104.00");
  });
});

describe("what a candle says (D224)", () => {
  it("is its time, which way the price went and the four prices, spoken and in the tooltip", async () => {
    render(<CandlestickChart {...five} />);
    await read("{Home}");
    expect(spoken()).toMatch(/^2 Mar 2026, 08:00 GMT: (Up|Down|Unchanged), Open 1\.\d{5}, High 1\.\d{5}, Low 1\.\d{5}, Close 1\.\d{5}$/);
    expect(tip()).toHaveTextContent(/^2 Mar 2026, 08:00 GMT(Up|Down|Unchanged)Open1\.\d{5}High1\.\d{5}Low1\.\d{5}Close1\.\d{5}$/);
  });
  it("says that the last one is still running", async () => {
    render(<CandlestickChart {...five} />);
    await read("{End}");
    expect(spoken()).toMatch(/^2 Mar 2026, 12:55 GMT \(so far\): /);
  });
  it("is Unchanged for a price that ended where it began, and only the date for a row without prices", async () => {
    render(<CandlestickChart {...shapes} />);
    await read("{Home}{ArrowRight>4/}");
    expect(spoken()).toBe("6 Mar 2026: Unchanged, Open 99.00, High 103.00, Low 95.00, Close 99.00");
    await read("{ArrowRight>2/}");
    expect(spoken()).toBe("10 Mar 2026: ");
  });
  it("is in the words of the app: the chart's own, then the provider's", async () => {
    const candleLabels = { open: "Eröffnung", high: "Hoch", low: "Tief", close: "Schluss", up: "Gestiegen", down: "Gefallen", same: "Unverändert" };
    const { unmount } = render(<PsiProvider formats={{ locale: "de" }} words={{ charts: { candleLabels } }}><CandlestickChart {...shapes} locale={undefined} /></PsiProvider>);
    await read("{Home}");
    // Under a provider its own voice speaks; the tooltip says the same.
    expect(tip()).toHaveTextContent("GestiegenEröffnung100,00Hoch106,00Tief98,00Schluss104,00");
    expect(screen.getByRole("list")).toHaveTextContent("GestiegenGefallen");
    unmount();
    render(<CandlestickChart {...shapes} candleLabels={{ ...candleLabels, up: "Plus" }} />);
    await read("{Home}");
    expect(spoken()).toContain("Plus, Eröffnung");
  });
  it("names its columns from `labels`, which wins over `candleLabels` for a price (D239)", async () => {
    render(<CandlestickChart {...shapes} labels={{ at: "Time", close: "Last" }} candleLabels={{ open: "Open bid", high: "High", low: "Low", close: "Slot", up: "Up", down: "Down", same: "Unchanged" }} />);
    await read("{Home}");
    expect(spoken()).toMatch(/Open bid 10.*Last 10/);
    expect(tip()).toHaveTextContent("Last");
    await userEvent.click(screen.getByRole("tab", { name: "Table" }));
    expect(screen.getAllByRole("columnheader").map((h) => h.textContent)).toEqual(["Time", "Open bid", "High", "Low", "Last"]);
  });
  it("heads the time column with its key when nothing names it", async () => {
    render(<CandlestickChart {...shapes} />);
    await userEvent.click(screen.getByRole("tab", { name: "Table" }));
    expect(screen.getAllByRole("columnheader")[0]).toHaveTextContent("At");
  });
  it("is in the table under the same words, with the missing prices as such", async () => {
    render(<CandlestickChart {...shapes} />);
    await userEvent.click(screen.getByRole("tab", { name: "Table" }));
    const table = within(screen.getByRole("table"));
    expect(table.getAllByRole("columnheader").slice(1).map((h) => h.textContent)).toEqual(["Open", "High", "Low", "Close"]);
    expect(table.getAllByRole("row")).toHaveLength(candleShapes.rows.length + 1);
  });
  it("is not spoken when a new price arrives under it, and is shown", async () => {
    const { rerender } = render(<CandlestickChart {...five} />);
    await read("{End}");
    const before = spoken();
    const rows = fiveMinutes.rows.map((r, i) => (i === 59 ? { ...r, close: 1.0999, high: 1.0999 } : r));
    rerender(<CandlestickChart {...five} data={{ ...fiveMinutes, rows }} />);
    expect(tip()).toHaveTextContent("Close1.09990");
    expect(spoken()).toBe(before);
  });
});

describe("the frame of the chart (D224)", () => {
  it("has a legend for hollow and filled from 400px, and none in a tile, where the tooltip shows the key", async () => {
    const { rerender } = render(<CandlestickChart {...five} width={400} />);
    expect(within(screen.getByRole("list")).getAllByRole("listitem").map((l) => l.textContent)).toEqual(["Up", "Down"]);
    rerender(<CandlestickChart {...five} width={399} />);
    expect(screen.queryByRole("list")).toBeNull();
    await read("{Home}");
    expect(tip()!.querySelector("path.candle")).not.toBeNull();
  });
  it("says that there is nothing to draw", () => {
    render(<CandlestickChart {...shapes} data={{ ...candleShapes, rows: [] }} />);
    expect(screen.getByText("No data")).toBeInTheDocument();
  });
  it("leaves the crosshair out of the candle", async () => {
    render(<CandlestickChart {...shapes} />);
    await read("{Home}");
    const box = pathBox(candles()[0]!);
    for (const line of all("line.crosshair")) {
      const [from, to] = [Number(line.getAttribute("y1")), Number(line.getAttribute("y2"))];
      expect(to <= box.top || from >= box.bottom).toBe(true);
    }
  });
});

describe("a time axis (D224)", () => {
  const labels = () => all('text[text-anchor="middle"]').map((t) => t.textContent);
  it("of a year of days leaves the weekends out, says the months, and keeps the missing holiday", () => {
    warned();
    render(<CandlestickChart {...shapes} data={yearOfDays} width={1120} height={400} spacing="time" closed={weekends} />);
    expect(labels()).toEqual(["2026", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sept", "Oct", "Nov", "Dec"]);
    const x = candles().map((c) => Number(/^M([\d.]+)/.exec(c.getAttribute("d")!)![1]));
    const steps = x.slice(1).map((n, i) => n - x[i]!);
    // Pixels are whole, so a step is 4 or 5; Christmas is the one of two.
    expect(steps.filter((s) => s > 7)).toHaveLength(1);
    expect(all("[data-psi-chart-cut]")).toHaveLength(0);
  });
  it("of hours cuts every night and the weekend from one timetable, over the change of the clock", () => {
    render(<CandlestickChart {...shapes} data={tradingHours} width={640} spacing="time" closed={nightsAndWeekends} />);
    expect(all("[data-psi-chart-cut]")).toHaveLength(3);
    expect(labels().filter((l) => l!.includes("Mar"))).toEqual(["26 Mar", "27 Mar", "30 Mar", "31 Mar"]);
  });
});

it("throws for a price column that is not there, as every chart does for its series (D224)", () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  expect(() => render(<CandlestickChart data={monthlySpend} label="Rent" x="month" />)).toThrow(/open/);
});
