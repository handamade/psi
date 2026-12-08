import type { Meta, StoryObj } from "@storybook/react-vite";
import { singleWithCompare } from "../fixtures";
import { Stat } from "./Stat";

const meta: Meta<typeof Stat> = {
  title: "Charts/Stat",
  component: Stat,
  args: { locale: "en-GB", data: { ...singleWithCompare, rows: [singleWithCompare.rows[2]!] }, field: "spend", compare: "previous" },
};
export default meta;
type Story = StoryObj<typeof Stat>;

/** Spending rose, which is bad news: the change takes the down tone. */
export const UpIsBad: Story = {
  args: { label: "Spending", goodDirection: "down" },
};

/** Income rose, which is good news: the change takes the up tone. */
export const UpIsGood: Story = {
  args: {
    label: "Income",
    goodDirection: "up",
    data: {
      columns: [
        { key: "income", kind: "money", currency: "EUR" },
        { key: "previous", kind: "money", currency: "EUR" },
      ],
      rows: [{ income: 438500, previous: 412000 }],
    },
    field: "income",
    compare: "previous",
  },
};
