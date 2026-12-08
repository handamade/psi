import type { Meta, StoryObj } from "@storybook/react-vite";
import { Meter } from "./Meter.js";

const meta: Meta<typeof Meter> = { title: "Components/Meter", component: Meter };
export default meta;
type Story = StoryObj<typeof Meter>;

/** A limit at each level: ok in the neutral tone, near from 90% (inclusive),
 * over past the limit with the bar full. */
export const Limit: Story = {
  render: () => (
    <div style={{ display: "grid", gap: 16, inlineSize: 320 }}>
      <Meter label="Groceries" value={340} max={500} valueText="€340 of €500" />
      <Meter label="Transport" value={450} max={500} valueText="€450 of €500" />
      <Meter label="Rent" value={500} max={500} valueText="€500 of €500" />
      <Meter label="Dining" value={540} max={500} valueText="€540 of €500, €40 over" />
    </div>
  ),
};

/** A goal fills in the accent and turns success when reached. */
export const Goal: Story = {
  render: () => (
    <div style={{ display: "grid", gap: 16, inlineSize: 320 }}>
      <Meter kind="goal" label="Holiday fund" value={1200} max={2000} valueText="€1,200 of €2,000" />
      <Meter kind="goal" label="Laptop" value={2000} max={2000} valueText="€2,000 of €2,000" />
    </div>
  ),
};

/** The default valueText, and an empty bar. */
export const Defaults: Story = {
  render: () => (
    <div style={{ display: "grid", gap: 16, inlineSize: 320 }}>
      <Meter label="Seats" value={3} max={8} />
      <Meter label="Refunds" value={0} max={10} />
    </div>
  ),
};
