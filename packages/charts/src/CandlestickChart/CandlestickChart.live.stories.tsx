import type { Meta, StoryObj } from "@storybook/react-vite";
import { useEffect, useState } from "react";
import { fiveMinutes } from "../fixtures";
import type { TypedTable } from "../types";
import { CandlestickChart } from "./CandlestickChart";

/** A chart whose prices move (D224). `no-vr`: it drives
 * apps/storybook/vr/charts.interaction.spec.ts and looks like the Tile story. */
const meta: Meta<typeof CandlestickChart> = {
  title: "Charts/CandlestickChart live",
  component: CandlestickChart,
  tags: ["no-vr"],
};
export default meta;
type Story = StoryObj<typeof CandlestickChart>;

/** Each `psi-tick` event on the window is a new price in the running candle, and every tenth starts a new one. */
function Ticking() {
  const [ticks, setTicks] = useState(0);
  useEffect(() => {
    const tick = () => setTicks((t) => t + 1);
    window.addEventListener("psi-tick", tick);
    return () => window.removeEventListener("psi-tick", tick);
  }, []);
  const rows = [...fiveMinutes.rows];
  for (let t = 0; t <= ticks; t++) {
    const last = rows.at(-1)!;
    const price = Number((Number(last.close) + 0.0001 * Math.sin(t * 1.7)).toFixed(5));
    if (t > 0 && t % 10 === 0) {
      rows.push({ at: Number(last.at) + 300_000, open: price, high: price, low: price, close: price });
      rows.shift();
    } else {
      rows[rows.length - 1] = { ...last, close: price, high: Math.max(Number(last.high), price), low: Math.min(Number(last.low), price) };
    }
  }
  const data: TypedTable = { ...fiveMinutes, rows };
  return <CandlestickChart data={data} label="EUR/USD" x="at" locale="en-GB" width={300} height={180} />;
}

export const Live: Story = { render: () => <Ticking /> };
