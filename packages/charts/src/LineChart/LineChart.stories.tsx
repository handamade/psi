import type { Meta, StoryObj } from "@storybook/react-vite";
import { monthlySpend, singleWithCompare } from "../fixtures";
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
