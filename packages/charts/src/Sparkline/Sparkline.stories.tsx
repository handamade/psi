import type { Meta, StoryObj } from "@storybook/react-vite";
import { monthlySpend } from "../fixtures";
import { Sparkline } from "./Sparkline";

const meta: Meta<typeof Sparkline> = {
  title: "Charts/Sparkline",
  component: Sparkline,
  args: { locale: "en-GB" },
};
export default meta;
type Story = StoryObj<typeof Sparkline>;

/** A small trend with the running month marked as incomplete. */
export const Default: Story = {
  args: { data: monthlySpend, label: "Food spending", x: "month", y: "food" },
};
