import type { Meta, StoryObj } from "@storybook/react-vite";
import { useEffect, useRef, useState } from "react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { hourlyPrices, intradayRate, monthlySpend, singleWithCompare, thousandRates, tradingWeek, tradingWeekClosed, weekends, yearOfDays } from "../fixtures";
import { LineChart } from "./LineChart";

const meta: Meta<typeof LineChart> = {
  title: "Charts/LineChart",
  component: LineChart,
  args: { locale: "en-GB", width: 480 },
};
export default meta;
type Story = StoryObj<typeof LineChart>;

/** Three series, each named at the end of its line. */
export const DirectLabels: Story = {
  args: { data: monthlySpend, label: "Spending by category", x: "month", series: ["rent", "food", "travel"] },
};

/** At a narrow width the end labels give way to a legend. */
export const Legend: Story = {
  args: { data: monthlySpend, label: "Spending by category", x: "month", series: ["rent", "food", "travel"], width: 260 },
};

/** One series against the previous period, dashed and muted, with the last month still running. */
export const Compare: Story = {
  args: {
    data: { ...singleWithCompare, partial: { rows: [3], current: 3 } },
    label: "Spending against the previous period",
    x: "month",
    series: ["spend"],
    compare: "previous",
  },
};

/** An exchange rate by the minute: round times, and an axis that fits the rate (D187). */
export const Intraday: Story = {
  args: { data: intradayRate, label: "EUR/USD, 2 March (London)", x: "at", series: ["eurusd"], labels: { eurusd: "EUR/USD" }, width: 640 },
};

/** Four days by the hour: the date where the day changes. Money fits its data only when asked (D187). */
export const SeveralDays: Story = {
  args: { data: hourlyPrices, label: "Share price", x: "at", series: ["bid", "ask"], valueRange: "data", width: 640 },
};

const week = { data: tradingWeek, label: "Share price (London)", x: "at", valueRange: "data", width: 640 } as const;

/** A week by the hour, evenly spaced: the nights and the weekend close up, and the line runs across them. */
export const WeekEven: Story = { args: { ...week, series: ["price"] } };

/** The same week with each row at its own time: the nights, the weekend and the hour without data are gaps (D214). */
export const WeekInTime: Story = { args: { ...week, series: ["price"], spacing: "time" } };

/** The same week with the hours the exchange is closed cut out, each cut marked on the axis. The missing hour stays a gap (D214). */
export const WeekClosedHours: Story = { args: { ...week, series: ["price"], spacing: "time", closed: tradingWeekClosed } };

/** At a phone's width (D214). */
export const WeekClosedHoursNarrow: Story = { args: { ...week, series: ["price"], spacing: "time", closed: tradingWeekClosed, width: 328 } };

/** Three months of closing prices. The weekends are left out, so the line runs on from Friday to Monday; the missing Christmas Day is a gap (D224). */
export const DaysWithoutWeekends: Story = {
  args: { data: { ...yearOfDays, rows: yearOfDays.rows.slice(-66) }, label: "Closing price", x: "at", series: ["close"], spacing: "time", closed: weekends, width: 640 },
};

/** 1,000 rows: Shift with an arrow key moves 50 of them (D214). Drives apps/storybook/vr/charts.interaction.spec.ts. */
export const ThousandRows: Story = {
  tags: ["no-vr"],
  args: { data: thousandRates, label: "EUR/USD, 2 March (London)", x: "at", series: ["eurusd"], labels: { eurusd: "EUR/USD" }, width: 640 },
};

/** The HTML a server sends for a chart with a fixed width, until a `psi-hydrate`
 * event on the window lets React take it over (D207). Drives
 * apps/storybook/vr/charts.interaction.spec.ts. */
export const ServerDrawn: Story = {
  tags: ["no-vr"],
  args: { data: monthlySpend, label: "Spending by category", x: "month", series: ["rent", "food", "travel"] },
  render: function ServerDrawnStory(args) {
    const box = useRef<HTMLDivElement>(null);
    const [chart] = useState(() => <LineChart {...args} />);
    const [html] = useState(() => renderToString(chart));
    useEffect(() => {
      let root: ReturnType<typeof hydrateRoot> | undefined;
      const start = () => {
        root ??= hydrateRoot(box.current!, chart);
      };
      window.addEventListener("psi-hydrate", start);
      return () => {
        window.removeEventListener("psi-hydrate", start);
        setTimeout(() => root?.unmount());
      };
    }, [chart]);
    return <div ref={box} dangerouslySetInnerHTML={{ __html: html }} />;
  },
};
