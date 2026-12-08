import type { Meta, StoryObj } from "@storybook/react-vite";
import { monthlySpend } from "../fixtures";
import { ChartTable } from "./ChartTable";

const meta: Meta<typeof ChartTable> = {
  title: "Charts/ChartTable",
  component: ChartTable,
  args: { locale: "en-GB" },
};
export default meta;
type Story = StoryObj<typeof ChartTable>;

/** The same typed data as the charts, as a table. */
export const Default: Story = {
  args: { data: monthlySpend, label: "Monthly spending" },
};
