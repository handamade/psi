import type { Meta, StoryObj } from "@storybook/react-vite";
import { monthlySpend, negativeFlows, netPositions, tradingWeek, tradingWeekClosed } from "../fixtures";
import { BarChart } from "./BarChart";

const meta: Meta<typeof BarChart> = {
  title: "Charts/BarChart",
  component: BarChart,
  args: { locale: "en-GB", width: 480 },
};
export default meta;
type Story = StoryObj<typeof BarChart>;

/** Two series side by side per month. */
export const Grouped: Story = {
  args: { data: monthlySpend, label: "Rent and food", x: "month", series: ["rent", "food"] },
};

/** Three series and an `other` column stacked, with the running month marked as incomplete. */
export const Stacked: Story = {
  args: {
    data: monthlySpend,
    label: "Monthly spending",
    x: "month",
    series: ["rent", "food", "travel"],
    other: "other",
    layout: "stacked",
  },
};

/** One series drawn as horizontal bars. */
export const Horizontal: Story = {
  args: { data: monthlySpend, label: "Food by month", x: "month", series: ["food"], orientation: "horizontal" },
};

/** Stacked bars with negative values below the baseline. */
export const Negative: Story = {
  args: {
    data: negativeFlows,
    label: "Money in and out",
    x: "month",
    series: ["income", "refunds", "fees"],
    layout: "stacked",
  },
};

/** Large amounts in the shorthand traders write, each with its sign (D187). */
export const ShortAmounts: Story = {
  args: { data: netPositions, label: "Net position", x: "currency", series: ["net"] },
};

/** Volume by the hour over a week, with the hours the exchange is closed cut out (D214). */
export const ClosedHours: Story = {
  args: { data: tradingWeek, label: "Shares traded (London)", x: "at", series: ["volume"], spacing: "time", closed: tradingWeekClosed, width: 640 },
};
