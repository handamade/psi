import type { Meta, StoryObj } from "@storybook/react-vite";
import { candleShapes, fiveMinutes, nightsAndWeekends, tradingHours, weekends, yearOfDays } from "../fixtures";
import { CandlestickChart } from "./CandlestickChart";

const meta: Meta<typeof CandlestickChart> = {
  title: "Charts/CandlestickChart",
  component: CandlestickChart,
  args: { locale: "en-GB", x: "at", width: 640 },
};
export default meta;
type Story = StoryObj<typeof CandlestickChart>;

/** Five hours in steps of five minutes: hollow where the price rose, filled where it fell. */
export const Intraday: Story = { args: { data: fiveMinutes, label: "EUR/USD (London)" } };

/** The same 60 candles as a tile on a dealing screen. */
export const Tile: Story = {
  args: { data: fiveMinutes, label: "EUR/USD", width: 300, height: 180 },
  decorators: [(Story) => <div style={{ width: 300 }}><Story /></div>],
};

/** A tile in compact density. */
export const TileCompact: Story = {
  args: { data: fiveMinutes, label: "EUR/USD", width: 300, height: 180 },
  decorators: [(Story) => <div data-psi-density="compact" style={{ width: 300 }}><Story /></div>],
};

/** Forty weeks of days, large. The weekends are left out. */
export const ManyDays: Story = { args: { data: { ...yearOfDays, rows: yearOfDays.rows.slice(0, 200) }, label: "Share price", spacing: "time", closed: weekends, width: 960, height: 400 } };

/** A year of days. The weekends are left out, and Christmas Day, which has no row, stays a gap. `no-vr`: it is wider than the page those pictures are taken of, and `ManyDays` looks like it. */
export const YearOfDays: Story = {
  tags: ["no-vr"],
  args: { data: yearOfDays, label: "Share price", spacing: "time", closed: weekends, width: 1120, height: 400 },
};

/** The same year with about 2px for each day: a line for each candle, thicker where the price fell. */
export const YearNarrow: Story = { args: { data: yearOfDays, label: "Share price", spacing: "time", closed: weekends } };

/** And with less than 2px for each: the range of every day, in one colour. */
export const YearTile: Story = {
  args: { data: yearOfDays, label: "Share price", spacing: "time", closed: weekends, width: 300, height: 180 },
  decorators: [(Story) => <div style={{ width: 300 }}><Story /></div>],
};

/** Four days by the hour, with every night from 17:00 and the weekend cut out by a weekly timetable. The clocks go forward in between. */
export const WeeklyTimetable: Story = { args: { data: tradingHours, label: "Share price (London)", spacing: "time", closed: nightsAndWeekends } };

/** A rise, a fall, two that hardly moved, one that ended where it began, one with a single price, and a day without prices. */
export const Shapes: Story = { args: { data: candleShapes, label: "Shapes of a candle", width: 480 } };

/** Where red means up. */
export const RedUp: Story = {
  args: { data: fiveMinutes, label: "EUR/USD", width: 480 },
  decorators: [(Story) => <div data-psi-direction="red-up"><Story /></div>],
};

/** Blue and orange, for readers who cannot tell green from red. */
export const BlueUp: Story = {
  args: { data: fiveMinutes, label: "EUR/USD", width: 480 },
  decorators: [(Story) => <div data-psi-direction="blue-up"><Story /></div>],
};
