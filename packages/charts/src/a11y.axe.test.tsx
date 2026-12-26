import { describe, it, expect } from "vitest";
import { render } from "@testing-library/react";
import axe from "axe-core";
import { BarChart, CandlestickChart, LineChart, Sparkline, Stat, ChartTable } from "./index.js";
import { candleShapes, monthlySpend, singleWithCompare } from "./fixtures.js";

const series = ["rent", "food", "travel"];

const cases: Array<[string, React.ReactElement]> = [
  ["BarChart grouped", <BarChart data={monthlySpend} label="Spending" x="month" series={series} width={480} />],
  ["BarChart stacked", <BarChart data={monthlySpend} label="Spending" x="month" series={series} layout="stacked" width={480} />],
  ["BarChart table view", <BarChart data={monthlySpend} label="Spending" x="month" series={series} defaultView="table" width={480} />],
  ["LineChart with direct labels", <LineChart data={monthlySpend} label="Spending" x="month" series={["rent", "food"]} width={480} />],
  ["LineChart with a legend", <LineChart data={monthlySpend} label="Spending" x="month" series={series} width={480} />],
  ["CandlestickChart", <CandlestickChart data={candleShapes} label="Price" x="at" width={480} />],
  ["CandlestickChart table view", <CandlestickChart data={candleShapes} label="Price" x="at" defaultView="table" width={480} />],
  ["Sparkline", <Sparkline data={monthlySpend} label="Food" x="month" y="food" />],
  ["Stat", <Stat data={singleWithCompare} label="Spend" field="spend" compare="previous" />],
  ["ChartTable", <ChartTable data={monthlySpend} label="Spending" />],
];

async function violationsOf(el: React.ReactElement): Promise<string[]> {
  const { container } = render(el);
  const results = await axe.run(container, {
    rules: { "color-contrast": { enabled: false } }, // jsdom cannot compute; gated at token build instead
  });
  return results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html).join(", ")}`);
}

describe("axe: no violations in rendered charts", () => {
  for (const [name, el] of cases) {
    it(name, async () => {
      expect(await violationsOf(el)).toEqual([]);
    });
  }
});
