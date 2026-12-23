import { Button } from "@handamade/psi-react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { intradayRate } from "../fixtures";
import type { TypedTable } from "../types";
import { LineChart } from "./LineChart";

/** A chart whose data changes (D187). `no-vr`: it drives
 * apps/storybook/vr/charts.interaction.spec.ts and looks like the Intraday story. */
const meta: Meta<typeof LineChart> = {
  title: "Charts/LineChart live",
  component: LineChart,
  tags: ["no-vr"],
};
export default meta;
type Story = StoryObj<typeof LineChart>;

/** Each press of the button moves every rate by one hundredth. */
function Ticking() {
  const [ticks, setTicks] = useState(0);
  const data: TypedTable = { ...intradayRate, rows: intradayRate.rows.map((r) => ({ ...r, eurusd: Number(r.eurusd) + ticks / 100 })) };
  return (
    <>
      <LineChart data={data} label="EUR/USD" x="at" series={["eurusd"]} labels={{ eurusd: "EUR/USD" }} locale="en-GB" width={640} />
      <Button data-tick onClick={() => setTicks((t) => t + 1)}>
        New rates
      </Button>
    </>
  );
}

export const Live: Story = { render: () => <Ticking /> };
