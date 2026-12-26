import React from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { Button } from "../Button/Button.js";
import { Dialog } from "../Dialog/Dialog.js";
import { Input } from "../Input/Input.js";
import { Stack } from "../Stack/Stack.js";
import { Table } from "./Table.js";
import type { TableProps } from "./Table.js";
import type { TableColumn } from "./tableColumns.js";
import type { TableListRow } from "./tableList.js";
import { TableBody } from "./TableBody.js";
import { TableCell } from "./TableCell.js";
import { TableContainer } from "./TableContainer.js";
import { TableGroupRow } from "./TableGroupRow.js";
import { TableHead } from "./TableHead.js";
import { TableHeaderCell } from "./TableHeaderCell.js";
import { TableRow } from "./TableRow.js";

/** D221: only the rows in view are drawn, and rows in groups with subtotals. */
const meta: Meta<typeof Table> = { title: "Data/Table many rows", component: Table };
export default meta;
type Story = StoryObj<typeof Table>;

const PAIRS = ["EUR/USD", "GBP/USD", "USD/JPY", "EUR/GBP", "AUD/USD", "USD/CHF"];
const BOOKS = ["Spot London", "Spot Zurich"];
const TRADERS = ["Ana Ruiz", "Wei Lin", "Omar Said"];
interface Deal { id: string; pair: string; book: string; side: "Buy" | "Sell"; amount: number; pnl: number; trader: string }
const DEALS: Deal[] = Array.from({ length: 5000 }, (_, i) => ({
  id: `D-${1001 + i}`,
  pair: PAIRS[(i * 7) % PAIRS.length],
  book: BOOKS[(i * 5) % 7 > 3 ? 1 : 0],
  side: i % 3 === 0 ? "Sell" : "Buy",
  amount: ((i * 7919) % 90 + 10) * 100_000,
  pnl: ((i * 613) % 1900) - 900,
  trader: TRADERS[i % 3],
}));
const BY_ID = new Map(DEALS.map((d) => [d.id, d]));
const number = new Intl.NumberFormat("en-GB");
const signed = (n: number) => (n < 0 ? `−${number.format(-n)}` : `+${number.format(n)}`);
const total = (deals: Deal[], of: "amount" | "pnl") => deals.reduce((sum, d) => sum + d[of], 0);

const COLUMNS: TableColumn[] = [
  { id: "id", visible: true, width: 160, pinned: "start" },
  { id: "side", visible: true, width: 88 },
  { id: "amount", visible: true, width: 144 },
  { id: "pnl", visible: true, width: 120 },
  { id: "trader", visible: true, width: 128 },
  { id: "do", visible: true, width: 96 },
];

const Head = () => (
  <TableHead>
    <TableRow>
      <TableHeaderCell>Deal</TableHeaderCell>
      <TableHeaderCell>Side</TableHeaderCell>
      <TableHeaderCell numeric>Amount</TableHeaderCell>
      <TableHeaderCell numeric>P&L</TableHeaderCell>
      <TableHeaderCell>Trader</TableHeaderCell>
      <TableHeaderCell>Action</TableHeaderCell>
    </TableRow>
  </TableHead>
);

const cells = (d: Deal, pnl = d.pnl) => (
  <>
    <TableCell rowHeader>{d.id}</TableCell>
    <TableCell tone={d.side === "Buy" ? "buy" : "sell"}>{d.side}</TableCell>
    <TableCell numeric>{number.format(d.amount)}</TableCell>
    <TableCell numeric tone={pnl < 0 ? "down" : "up"}>{signed(pnl)}</TableCell>
    <TableCell>{d.trader}</TableCell>
    <TableCell><Button size={24} aria-label={`Close ${d.id}`}>Close</Button></TableCell>
  </>
);
const DealRow = React.memo(function DealRow({ id }: { id: string }) {
  return <TableRow>{cells(BY_ID.get(id)!)}</TableRow>;
});

function useScroll(top: number | undefined) {
  const box = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    if (top !== undefined) box.current!.scrollTop = top;
  }, []);
  return box;
}

interface ListProps extends Partial<TableProps> { n?: number; top?: number; compact?: boolean; inline?: number }
function List({ n = 5000, top, compact, inline = 720, ...props }: ListProps) {
  const [selected, setSelected] = React.useState<ReadonlySet<string>>(() => new Set(["D-1003", "D-3501"]));
  const ids = React.useMemo(() => DEALS.slice(0, n).map((d) => d.id), [n]);
  return (
    <TableContainer ref={useScroll(top)} maxBlockSize={400} style={{ inlineSize: inline, maxInlineSize: "100%" }} data-psi-density={compact ? "compact" : undefined}>
      <Table aria-label="Deals" rows={ids} layout="fixed" columns={COLUMNS} stickyHeader selectable selected={selected} onSelectionChange={setSelected} {...props}>
        <Head />
        <TableBody>{(id) => <DealRow id={id} />}</TableBody>
      </Table>
    </TableContainer>
  );
}

/** Five thousand rows, scrolled to the middle: about twenty of them are on the page. */
export const Middle: Story = { render: () => <List top={99_990} /> };

/** The same rows, 24px high, at the end of the list. */
export const CompactEnd: Story = { render: () => <List compact top={1_000_000} /> };

// ── Groups ────────────────────────────────────────────────────────

function GroupCells({ deals }: { deals: Deal[] }) {
  const pnl = total(deals, "pnl");
  return (
    <>
      <TableCell />
      <TableCell numeric>{number.format(total(deals, "amount"))}</TableCell>
      <TableCell numeric tone={pnl < 0 ? "down" : "up"}>{signed(pnl)}</TableCell>
      <TableCell />
      <TableCell />
    </>
  );
}
const useOpen = (first: string[]) => {
  const [open, setOpen] = React.useState<ReadonlySet<string>>(() => new Set(first));
  const change = (id: string) => (next: boolean) =>
    setOpen((was) => {
      const now = new Set(was);
      if (next) now.add(id);
      else now.delete(id);
      return now;
    });
  return { open, change };
};

/** An ordinary table: every row drawn, a disclosure button for each group. */
function Plain(props: Partial<TableProps>) {
  const { open, change } = useOpen(["EUR/USD"]);
  const [selected, setSelected] = React.useState<ReadonlySet<string>>(() => new Set(["D-1001"]));
  const deals = DEALS.slice(0, 24);
  return (
    <Table aria-label="Deals by pair" selected={selected} onSelectionChange={setSelected} {...props}>
      <Head />
      <TableBody>
        {PAIRS.slice(0, 4).map((pair) => {
          const members = deals.filter((d) => d.pair === pair);
          return (
            <React.Fragment key={pair}>
              <TableGroupRow label={pair} count={members.length} open={open.has(pair)} onOpenChange={change(pair)}>
                <GroupCells deals={members} />
              </TableGroupRow>
              {open.has(pair) && members.map((d) => <TableRow key={d.id} rowId={d.id} level={2}>{cells(d)}</TableRow>)}
            </React.Fragment>
          );
        })}
      </TableBody>
    </Table>
  );
}

export const Groups: Story = { render: () => <Plain /> };

export const GroupsWithCheckboxes: Story = { render: () => <Plain selectable size={32} /> };

/** Groups in groups over the whole list, with keys, checkboxes and a pinned column. */
function Deep({ top, compact, inline = 720, first = ["EUR/USD", "EUR/USD Spot Zurich", "GBP/USD"], ...props }: ListProps & { first?: string[] }) {
  const { open, change } = useOpen(first);
  const [selected, setSelected] = React.useState<ReadonlySet<string>>(new Set());
  const groups = React.useMemo(() => {
    const all = new Map<string, Deal[]>();
    for (const d of DEALS) {
      for (const key of [d.pair, `${d.pair} ${d.book}`]) {
        if (!all.has(key)) all.set(key, []);
        all.get(key)!.push(d);
      }
    }
    return all;
  }, []);
  const rows = React.useMemo(() => {
    const list: TableListRow[] = [];
    for (const pair of PAIRS) {
      list.push({ id: pair, group: true });
      if (!open.has(pair)) continue;
      for (const book of BOOKS) {
        const id = `${pair} ${book}`;
        list.push({ id, group: true, level: 2 });
        if (open.has(id)) for (const d of groups.get(id)!) list.push(d.id);
      }
    }
    return list;
  }, [open, groups]);
  return (
    <TableContainer ref={useScroll(top)} maxBlockSize={440} style={{ inlineSize: inline, maxInlineSize: "100%" }} data-psi-density={compact ? "compact" : undefined}>
      <Table aria-label="Deals by pair and book" grid rows={rows} layout="fixed" columns={COLUMNS} stickyHeader selectable selected={selected} onSelectionChange={setSelected} {...props}>
        <Head />
        <TableBody>
          {(id) => {
            const members = groups.get(id);
            if (!members) return <DealRow id={id} />;
            const book = BOOKS.find((b) => id.endsWith(b));
            return (
              <TableGroupRow label={book ?? id} count={members.length} open={open.has(id)} onOpenChange={change(id)}>
                <GroupCells deals={members} />
              </TableGroupRow>
            );
          }}
        </TableBody>
      </Table>
    </TableContainer>
  );
}

export const GroupsInGroups: Story = { render: () => <Deep /> };

/** Narrow, so that it scrolls sideways past the pinned column. */
export const GroupsPinned: Story = {
  render: function Render() {
    const box = React.useRef<HTMLDivElement>(null);
    React.useEffect(() => box.current!.firstElementChild!.scrollTo({ left: 160, top: 60, behavior: "instant" }), []);
    return <div ref={box}><Deep inline={480} compact /></div>;
  },
};

// ── For the browser tests ─────────────────────────────────────────

export const Keys: Story = {
  tags: ["no-vr"],
  render: () => (
    <Stack gap={16} align="start">
      <Input aria-label="Before" />
      <List grid />
      <Input aria-label="After" />
    </Stack>
  ),
};

export const GroupKeys: Story = {
  tags: ["no-vr"],
  render: () => (
    <Stack gap={16} align="start">
      <Input aria-label="Before" />
      <Deep />
    </Stack>
  ),
};

/** The page scrolls, and the header sticks to it. */
export const Page: Story = {
  tags: ["no-vr"],
  render: function Render() {
    const ids = React.useMemo(() => DEALS.map((d) => d.id), []);
    const [filters, setFilters] = React.useState(true);
    return (
      <Stack gap={16}>
        <Button onClick={() => setFilters(!filters)}>{filters ? "Close the filters" : "Open the filters"}</Button>
        {filters && <div style={{ blockSize: 600 }}>Filters</div>}
        <Table aria-label="Deals" rows={ids} layout="fixed" columns={COLUMNS} stickyHeader>
          <Head />
          <TableBody>{(id) => <DealRow id={id} />}</TableBody>
        </Table>
        <div style={{ blockSize: 300 }}>After</div>
      </Stack>
    );
  },
};

/** In compact density a row with a button is a pixel higher than one without, and here
 * only the rows from the 2,001st on have one. */
export const HigherFurtherOn: Story = {
  tags: ["no-vr"],
  render: function Render() {
    const [ids, setIds] = React.useState(() => DEALS.map((d) => d.id));
    const box = React.useRef<HTMLDivElement>(null);
    const filter = () => {
      box.current!.scrollTop = 0;
      setIds((all) => all.slice(1990));
    };
    return (
      <Stack gap={16} align="start">
        <Button onClick={filter}>Leave out the first 1,990</Button>
        <TableContainer ref={box} maxBlockSize={400} style={{ inlineSize: 720 }} data-psi-density="compact">
          <Table aria-label="Deals" grid rows={ids} layout="fixed" stickyHeader>
            <TableHead>
              <TableRow><TableHeaderCell>Deal</TableHeaderCell><TableHeaderCell>Action</TableHeaderCell></TableRow>
            </TableHead>
            <TableBody>
              {(id) => (
                <TableRow>
                  <TableCell rowHeader>{id}</TableCell>
                  <TableCell>{Number(id.slice(2)) > 3000 && <Button>Close</Button>}</TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Stack>
    );
  },
};

/** A new order twenty times a second, by a number that keeps changing. */
export const LiveOrder: Story = {
  tags: ["no-vr"],
  render: function Render() {
    const [tick, setTick] = React.useState(0);
    const [on, setOn] = React.useState(false);
    React.useEffect(() => {
      if (!on) return;
      const timer = setInterval(() => setTick((n) => n + 1), 50);
      return () => clearInterval(timer);
    }, [on]);
    const pnl = (i: number) => DEALS[i].pnl + ((i * 31 + tick * 97) % 401) - 200;
    const ids = React.useMemo(
      () => DEALS.map((d, i) => ({ id: d.id, pnl: pnl(i) })).sort((a, b) => b.pnl - a.pnl || (a.id < b.id ? -1 : 1)).map((d) => d.id),
      [tick],
    );
    return (
      <Stack gap={16} align="start">
        <Button onClick={() => setOn(!on)}>{on ? "Stop" : "Start"}</Button>
        <TableContainer maxBlockSize={400} style={{ inlineSize: 720 }}>
          <Table aria-label="Deals" rows={ids} layout="fixed" columns={COLUMNS} stickyHeader>
            <Head />
            <TableBody>{(id) => <TableRow>{cells(BY_ID.get(id)!, pnl(Number(id.slice(2)) - 1001))}</TableRow>}</TableBody>
          </Table>
        </TableContainer>
      </Stack>
    );
  },
};

/** A row that opens a dialog, in a list that gets a new order meanwhile. */
export const WithDialog: Story = {
  tags: ["no-vr"],
  render: function Render() {
    const [asked, setAsked] = React.useState<string | null>(null);
    const [turned, setTurned] = React.useState(false);
    const ids = React.useMemo(() => (turned ? [...DEALS].reverse() : DEALS).map((d) => d.id), [turned]);
    return (
      <>
        <TableContainer maxBlockSize={400} style={{ inlineSize: 720 }}>
          <Table aria-label="Deals" grid rows={ids} layout="fixed" stickyHeader>
            <Head />
            <TableBody>
              {(id) => (
                <TableRow>
                  <TableCell rowHeader>{id}</TableCell>
                  <TableCell /><TableCell /><TableCell /><TableCell />
                  <TableCell><Button size={24} onClick={() => setAsked(id)}>Close {id}</Button></TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </TableContainer>
        <Dialog open={asked !== null} onClose={() => setAsked(null)} title={`Close ${asked}?`}>
          <Button onClick={() => setTurned(true)}>Turn the list round</Button>
        </Dialog>
      </>
    );
  },
};
