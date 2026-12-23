import React from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { Button } from "../Button/Button.js";
import { IconButton } from "../IconButton/IconButton.js";
import { IconExternalLink } from "../icons/index.js";
import { Tag } from "../Tag/Tag.js";
import { Tooltip } from "../Tooltip/Tooltip.js";
import { Stack } from "../Stack/Stack.js";
import { Table } from "./Table.js";
import { TableHead } from "./TableHead.js";
import { TableBody } from "./TableBody.js";
import { TableRow } from "./TableRow.js";
import { TableCell } from "./TableCell.js";
import { TableHeaderCell } from "./TableHeaderCell.js";
import { TableCaption } from "./TableCaption.js";
import { TableContainer } from "./TableContainer.js";
import type { TableSize } from "./Table.js";

/** D194: up, down, buy and sell; a flash; a bar in a cell; wrapped text. */
const meta: Meta<typeof Table> = { title: "Data/Table live", component: Table };
export default meta;
type Story = StoryObj<typeof Table>;

type Direction = "up" | "down";
const ARROW = { up: "▲", down: "▼" } as const;
const QUOTES = [
  { pair: "EUR/USD", rate: "1.08442", change: "+0.31%", to: "up", side: "Buy", filled: 0.72, flash: "up" },
  { pair: "GBP/USD", rate: "1.27110", change: "−0.12%", to: "down", side: "Sell", filled: 0.35, flash: "down" },
  { pair: "USD/JPY", rate: "151.377", change: "+0.04%", to: "up", side: "Buy", filled: 1, flash: undefined },
  { pair: "USD/CHF", rate: "0.88015", change: "−0.48%", to: "down", side: "Sell", filled: 0.08, flash: undefined },
] as const;

/** A flash held still for the camera: `data-psi-table-flash` is what Table sets itself. */
const held = (flash: Direction | undefined) => ({ "data-psi-table-flash": flash }) as object;

function Prices({ selected, caption }: { selected?: string; caption?: string }) {
  return (
    <Table size={32} selectable={selected !== undefined} selected={new Set(selected ? [selected] : [])} onSelectionChange={() => {}}>
      {caption && <TableCaption>{caption}</TableCaption>}
      <TableHead>
        <TableRow>
          <TableHeaderCell>Pair</TableHeaderCell>
          <TableHeaderCell numeric>Rate</TableHeaderCell>
          <TableHeaderCell numeric>Change</TableHeaderCell>
          <TableHeaderCell>Side</TableHeaderCell>
          <TableHeaderCell numeric>Filled</TableHeaderCell>
        </TableRow>
      </TableHead>
      <TableBody>
        {QUOTES.map((q) => (
          <TableRow key={q.pair} rowId={q.pair}>
            <TableCell rowHeader>{q.pair}</TableCell>
            <TableCell numeric {...held(q.flash)}>{q.rate}</TableCell>
            <TableCell numeric tone={q.to}>{ARROW[q.to]} {q.change}</TableCell>
            <TableCell tone={q.side === "Buy" ? "buy" : "sell"}>{q.side}</TableCell>
            <TableCell numeric bar={q.filled} barTone={q.side === "Buy" ? "buy" : "sell"}>{Math.round(q.filled * 100)}%</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

/** Tones, a flash each way and bars, on rows at rest and on a selected one. */
export const Market: Story = { render: () => <Prices selected="GBP/USD" /> };

/** The three presets, each on a part of the page. */
export const Directions: Story = {
  render: () => (
    <Stack gap={24}>
      {(["green-up", "red-up", "blue-up"] as const).map((preset) => (
        <div key={preset} data-testid={preset} data-psi-direction={preset}>
          <Prices caption={preset} />
        </div>
      ))}
    </Stack>
  ),
};

/** Bars from either side, as a price ladder has them, and every tone. */
export const Bars: Story = {
  render: () => (
    <Table size={24} layout="fixed">
      <TableHead>
        <TableRow>
          <TableHeaderCell numeric>Bid size</TableHeaderCell>
          <TableHeaderCell numeric>Bid</TableHeaderCell>
          <TableHeaderCell>Ask</TableHeaderCell>
          <TableHeaderCell>Ask size</TableHeaderCell>
          <TableHeaderCell numeric>Share</TableHeaderCell>
        </TableRow>
      </TableHead>
      <TableBody>
        {[0, 0.2, 0.45, 0.8, 1].map((share, i) => (
          <TableRow key={share}>
            <TableCell numeric bar={share} barTone="buy" barFrom="end">{share * 500}</TableCell>
            <TableCell numeric tone="buy">{(1.0844 - i / 10000).toFixed(4)}</TableCell>
            <TableCell tone="sell">{(1.0845 + i / 10000).toFixed(4)}</TableCell>
            <TableCell bar={share} barTone="sell">{share * 400}</TableCell>
            <TableCell numeric bar={share}>{share * 100}%</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  ),
};

const LONG = "Interest rate swap, five years, paid quarterly against the three month rate";
const HASH = "0x9f2c4e7ab1d8836e5f0c7721bb94ea60d3f15c88";

/** Text that wraps, at each size, beside rows of one line and of a control. */
export const Wrapped: Story = {
  render: () => (
    <Stack gap={16}>
      {([24, 32, 40, 48] as TableSize[]).map((size) => (
        <Table key={size} size={size} data-testid={`wrapped-${size}`} style={{ inlineSize: 520 }}>
          <TableBody>
            <TableRow>
              <TableCell style={{ inlineSize: 260 }}>{LONG}</TableCell>
              <TableCell wrap="anywhere">{HASH}</TableCell>
            </TableRow>
            <TableRow>
              <TableCell>One line</TableCell>
              <TableCell>Text with <strong>weight</strong> in it</TableCell>
            </TableRow>
            <TableRow>
              <TableCell><Button size={size}>Close</Button></TableCell>
              <TableCell><Tag>Open</Tag></TableCell>
            </TableRow>
            <TableRow>
              <TableCell><Tooltip content="Close the trade"><Button size={size}>Close</Button></Tooltip></TableCell>
              <TableCell><IconButton size={size} href="#trade" aria-label="Open the trade"><IconExternalLink /></IconButton></TableCell>
            </TableRow>
            <TableRow>
              <TableCell><IconExternalLink size={24} /></TableCell>
              <TableCell><Tooltip content="Not settled"><Tag>Open</Tag></Tooltip></TableCell>
            </TableRow>
          </TableBody>
        </Table>
      ))}
    </Stack>
  ),
};

/** Three header rows and nothing under them, bare: every cell that reaches the
 * bottom edge gives its line to the frame. And a table nested in a cell. */
export const Edges: Story = {
  render: () => (
    <Stack gap={24}>
      <Table data-testid="edges" selectable selected={new Set()} onSelectionChange={() => {}}>
        <TableHead>
          <TableRow>
            <TableHeaderCell colSpan={2}>Trade</TableHeaderCell>
            <TableHeaderCell rowSpan={3}>State</TableHeaderCell>
          </TableRow>
          <TableRow>
            <TableHeaderCell rowSpan={2}>Pair</TableHeaderCell>
            <TableHeaderCell>Near leg</TableHeaderCell>
          </TableRow>
          <TableRow>
            <TableHeaderCell>Rate</TableHeaderCell>
          </TableRow>
        </TableHead>
        <TableBody>{[]}</TableBody>
      </Table>
      <Table data-testid="nested" selectable selected={new Set()} onSelectionChange={() => {}}>
        <TableHead>
          <TableRow><TableHeaderCell>Trade</TableHeaderCell><TableHeaderCell>Legs</TableHeaderCell></TableRow>
        </TableHead>
        <TableBody>
          <TableRow rowId="s1">
            <TableCell rowHeader>Swap 1</TableCell>
            <TableCell>
              <Table size={24}>
                <TableBody>
                  <TableRow><TableCell rowHeader>Near</TableCell><TableCell numeric>1.0844</TableCell></TableRow>
                  <TableRow><TableCell rowHeader>Far</TableCell><TableCell numeric>1.0861</TableCell></TableRow>
                </TableBody>
              </Table>
            </TableCell>
          </TableRow>
        </TableBody>
      </Table>
    </Stack>
  ),
};

/** Numbers that change, for the browser tests and for measuring: rows of eight
 * cells, four of them numbers that change. `rate` numbers a second are spread
 * over the rows and published once a frame, as the Live data guide says; with 0,
 * call `window.__tick(rowIndex, by)`. */
function LiveTable({ rows, rate, flash }: { rows: number; rate: number; flash: boolean }) {
  const [values, setValues] = React.useState(() => Array.from({ length: rows }, (_, i) => 100 + i));
  const change = React.useCallback((moves: [number, number][]) => {
    setValues((now) => {
      const next = [...now];
      for (const [i, by] of moves) next[i]! += by;
      return next;
    });
  }, []);
  React.useEffect(() => {
    (window as unknown as { __tick: unknown }).__tick = (i: number, by: number) => change([[i, by]]);
    if (rate === 0) return;
    // The same rows in the same order on every run.
    let n = 0;
    let owed = 0;
    let last = performance.now();
    let frame = requestAnimationFrame(function publish(now) {
      owed += ((now - last) / 1000) * (rate / 4);
      last = now;
      const moves: [number, number][] = [];
      for (; owed >= 1; owed--) moves.push([(++n * 7919) % rows, n % 2 === 0 ? 0.25 : -0.25]);
      if (moves.length > 0) change(moves);
      frame = requestAnimationFrame(publish);
    });
    return () => cancelAnimationFrame(frame);
  }, [rate, rows, change]);
  return (
    <TableContainer aria-label="Live prices" maxBlockSize={700}>
      <Table size={24} stickyHeader>
        <TableHead>
          <TableRow>
            {["Row", "Venue", "Side", "Filled"].map((h) => <TableHeaderCell key={h}>{h}</TableHeaderCell>)}
            {["Bid", "Ask", "Middle", "Last"].map((h) => <TableHeaderCell key={h} numeric>{h}</TableHeaderCell>)}
          </TableRow>
        </TableHead>
        <TableBody>{values.map((v, i) => <LiveRow key={i} n={i} value={v} flash={flash} />)}</TableBody>
      </Table>
    </TableContainer>
  );
}

const LiveRow = React.memo(function LiveRow({ n, value, flash }: { n: number; value: number; flash: boolean }) {
  return (
    <TableRow>
      <TableCell rowHeader>{n}</TableCell>
      <TableCell>London</TableCell>
      <TableCell>Buy</TableCell>
      <TableCell numeric bar={(n % 10) / 10}>{(n % 10) * 10}%</TableCell>
      {[0, 0.5, 0.25, 0.1].map((by) => (
        <TableCell key={by} numeric flash={flash ? value + by : undefined}>{(value + by).toFixed(2)}</TableCell>
      ))}
    </TableRow>
  );
});

export const Ticking: StoryObj<{ rows: number; rate: number; flash: boolean }> = {
  tags: ["no-vr"],
  // The checker walks every cell for seconds at a time, inside what is measured.
  parameters: { a11y: { test: "off" } },
  args: { rows: 100, rate: 0, flash: true },
  render: (args) => <LiveTable {...args} />,
};
