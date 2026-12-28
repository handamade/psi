import React from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { Stack } from "../Stack/Stack.js";
import { Table } from "./Table.js";
import type { TableProps, TableSortState } from "./Table.js";
import type { TableColumn } from "./tableColumns.js";
import { TableHead } from "./TableHead.js";
import { TableBody } from "./TableBody.js";
import { TableRow } from "./TableRow.js";
import { TableCell } from "./TableCell.js";
import { TableHeaderCell } from "./TableHeaderCell.js";
import { TableContainer } from "./TableContainer.js";
import { TableGroupRow } from "./TableGroupRow.js";

/** D222: columns that people make wider or narrower, and put in another order. */
const meta: Meta<typeof Table> = { title: "Data/Table columns", component: Table };
export default meta;
type Story = StoryObj<typeof Table>;

const PARTIES = ["Northwind Bank", "Contoso Capital", "Fabrikam Fund", "Tailspin Trust"];
const TRADERS = ["Ana Ruiz", "Wei Lin", "Omar Said"];
interface Trade { id: string; party: string; side: string; amount: string; rate: string; trader: string; settles: string }
const amount = new Intl.NumberFormat("en-GB");
const make = (n: number): Trade[] =>
  Array.from({ length: n }, (_, i) => ({
    id: `T-${1041 + i}`,
    party: PARTIES[i % 4],
    side: i % 3 === 0 ? "Sell" : "Buy",
    amount: amount.format(((i * 7919) % 90 + 10) * 100_000),
    rate: (1.08 + ((i * 31) % 97) / 10_000).toFixed(4),
    trader: TRADERS[i % 3],
    settles: `${String((i % 27) + 1).padStart(2, "0")} Jan 2027`,
  }));

type Key = keyof Trade;
const LABELS: Record<Key, string> = { id: "Trade", party: "Counterparty", side: "Side", amount: "Amount", rate: "Rate", trader: "Trader", settles: "Settles" };
const NUMERIC = new Set<string>(["amount", "rate"]);
const COLUMNS: TableColumn[] = [
  { id: "id", visible: true, width: 112 },
  { id: "party", visible: true, width: 152 },
  { id: "side", visible: true, width: 88 },
  { id: "amount", visible: true, width: 128 },
  { id: "rate", visible: true, width: 104 },
  { id: "trader", visible: true, width: 128 },
  { id: "settles", visible: true, width: 128 },
];
const PINNED: TableColumn[] = COLUMNS.map((c, i) => (i < 2 ? { ...c, pinned: "start" } : c));

/** For the specs: what was drawn, and what was reported. */
interface Log { rows: number; reports: TableColumn[][] }
const log = (): Log => ((window as unknown as { log?: Log }).log ??= { rows: 0, reports: [] });

const Row = React.memo(function Row({ t, shown }: { t: Trade; shown: string }) {
  React.useEffect(() => void log().rows++);
  return (
    <TableRow rowId={t.id}>
      {(shown.split(" ") as Key[]).map((id) => (
        <TableCell key={id} rowHeader={id === "id"} numeric={NUMERIC.has(id)}>{t[id]}</TableCell>
      ))}
    </TableRow>
  );
});

interface BlotterProps extends Partial<TableProps> {
  start?: TableColumn[];
  n?: number;
  /** Only the rows in view are drawn. */
  listed?: boolean;
  inline?: number | string;
  height?: number;
  /** Widths on the header cells. */
  lengths?: Partial<Record<Key, string>>;
  /** After it is drawn, once. */
  then?: (box: HTMLElement) => void;
}

function Blotter({ start = COLUMNS, n = 6, listed, inline = 640, height, then, lengths = {}, ...props }: BlotterProps) {
  const [data] = React.useState(() => new Map(make(n).map((t) => [t.id, t])));
  const ids = React.useMemo(() => [...data.keys()], [data]);
  const [columns, setColumns] = React.useState(start);
  const [selected, setSelected] = React.useState<ReadonlySet<string>>(new Set(["T-1043"]));
  const [sort, setSort] = React.useState<TableSortState | null>(null);
  const ref = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    // The tools look at the page once the table has been drawn with them.
    const frame = requestAnimationFrame(() => then?.(ref.current!));
    return () => cancelAnimationFrame(frame);
  }, [then]);
  const shown = columns.filter((c) => c.visible).map((c) => c.id).join(" ");
  const row = (id: string) => <Row key={id} t={data.get(id)!} shown={shown} />;
  return (
    <div style={{ inlineSize: inline, maxInlineSize: "100%" }}>
      <TableContainer ref={ref} aria-label="Trades" maxBlockSize={height}>
        <Table
          columns={columns}
          onColumnsChange={(next) => {
            log().reports.push(next);
            setColumns(next);
          }}
          resizableColumns
          movableColumns
          sortable
          sort={sort}
          onSortChange={setSort}
          selected={selected}
          onSelectionChange={setSelected}
          rows={listed ? ids : undefined}
          {...props}
        >
          <TableHead>
            <TableRow>
              {(shown.split(" ") as Key[]).map((id) => (
                <TableHeaderCell key={id} sortKey={id === "trader" || id === "settles" ? undefined : id} numeric={NUMERIC.has(id)} width={lengths[id]}>
                  {LABELS[id]}
                </TableHeaderCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>{listed ? row : ids.map(row)}</TableBody>
        </Table>
      </TableContainer>
    </div>
  );
}

/** Holds a drag still for the camera: a pointer that is not there, so the real one
 * does not end it. */
const hold = (target: HTMLElement, by: number) => {
  const cell = target.closest("th")!;
  target.setPointerCapture = cell.setPointerCapture = () => {};
  const { left, width, top } = target.getBoundingClientRect();
  const at = (type: string, x: number) =>
    target.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 99, pointerType: "mouse", buttons: 1, clientX: x, clientY: top + 8 }));
  at("pointerdown", left + width / 2);
  at("pointermove", left + width / 2 + by);
};
const header = (box: HTMLElement, at: number) => box.querySelectorAll<HTMLElement>("thead th")[at];
const handle = (box: HTMLElement, at: number) => header(box, at).querySelector<HTMLElement>("[data-psi-table-column-handle]")!;

/** A handle at the end of each header, and headers that can be dragged. */
export const WidthsAndOrder: Story = { render: () => <Blotter /> };

/** Room that is left stays empty at the end, with the lines and grounds of the rows. */
export const RoomLeft: Story = { render: () => <Blotter start={COLUMNS.slice(0, 4)} selectable size={32} inline={760} /> };

/** The last column takes that room, and has no handle. */
export const LastColumnFills: Story = {
  render: () => <Blotter start={COLUMNS.slice(0, 4)} selectable size={32} inline={760} lastColumnFills />,
};

/** The same with less room than the columns need: it scrolls, and the last one keeps its width. */
export const LastColumnKeepsItsWidth: Story = { tags: ["no-vr"], render: () => <Blotter lastColumnFills /> };

const LENGTHS: Partial<Record<Key, string>> = {
  id: "calc(8ch + 2 * max(var(--psi-table-default-cell-padding-x), 12px))",
  party: "calc(18ch + 2 * max(var(--psi-table-default-cell-padding-x), 12px))",
  amount: "calc(11ch + 2 * max(var(--psi-table-default-cell-padding-x), 12px))",
};
/** Without a `width` in `columns`: the header's own is a length that follows the
 * density, until a person drags the column, and *Enter* on the handle returns to it. */
export const WidthsThatFollowTheDensity: Story = {
  render: () => {
    const start = (["id", "party", "amount"] as const).map((id) => ({ id, visible: true }));
    return (
      <Stack gap={24}>
        <Blotter start={start} n={3} lengths={LENGTHS} />
        <div data-psi-density="compact"><Blotter start={start} n={3} lengths={LENGTHS} /></div>
      </Stack>
    );
  },
};

const focusHandle = (box: HTMLElement) => handle(box, 1).focus();
export const FocusOnAHandle: Story = { render: () => <Blotter then={focusHandle} /> };

const holdWidth = (box: HTMLElement) => hold(handle(box, 1), 48);
export const WhileAWidthIsDragged: Story = { render: () => <Blotter then={holdWidth} /> };

const holdOrder = (box: HTMLElement) => hold(header(box, 1).querySelector("button")!, 190);
export const WhileAColumnIsMoved: Story = { render: () => <Blotter then={holdOrder} /> };

/** What does not fit ends in an ellipsis; a header stays on one line. */
export const Narrow: Story = {
  render: () => <Blotter start={COLUMNS.map((c) => ({ ...c, width: 64 }))} />,
};

export const GridWithPinnedColumns: Story = {
  render: () => <Blotter grid selectable stickyHeader n={40} height={320} start={PINNED} />,
};

/** The last column's handle is inside, beside its sort mark. */
export const EndsWithANumber: Story = { render: () => <Blotter start={COLUMNS.slice(0, 4)} inline={482} /> };

export const Small: Story = { render: () => <Blotter start={COLUMNS.slice(0, 5)} selectable size={24} inline={680} /> };

/** Five thousand rows, of which those in view are drawn. */
export const ManyRows: Story = {
  tags: ["no-vr"],
  render: () => <Blotter grid stickyHeader listed n={5000} height={320} start={PINNED} />,
};

export const RightToLeft: Story = {
  render: () => (
    <div dir="rtl">
      <Blotter grid start={PINNED} />
    </div>
  ),
};

/** A column under a header over several stays in its group. */
function Grouped() {
  const [columns, setColumns] = React.useState<TableColumn[]>(COLUMNS.slice(0, 5));
  const deal = new Set(["side", "amount", "rate"]);
  const cells: React.ReactNode[] = [];
  let group = false;
  for (const { id } of columns) {
    if (!deal.has(id)) cells.push(<TableHeaderCell key={id} rowSpan={2}>{LABELS[id as Key]}</TableHeaderCell>);
    else if (!group) {
      group = true;
      cells.push(<TableHeaderCell key="deal" colSpan={3}>Deal</TableHeaderCell>);
    }
  }
  const row = (t: Trade) =>
    columns.map(({ id }) => <TableCell key={id} rowHeader={id === "id"} numeric={NUMERIC.has(id)}>{t[id as Key]}</TableCell>);
  return (
    <TableContainer aria-label="Trades">
      <Table columns={columns} onColumnsChange={setColumns} resizableColumns movableColumns>
        <TableHead>
          <TableRow>{cells}</TableRow>
          <TableRow>
            {columns.filter((c) => deal.has(c.id)).map(({ id }) => (
              <TableHeaderCell key={id} numeric={NUMERIC.has(id)}>{LABELS[id as Key]}</TableHeaderCell>
            ))}
          </TableRow>
        </TableHead>
        <TableBody>
          <TableGroupRow label="January" count={4} open onOpenChange={() => {}} colSpan={5} />
          {make(4).map((t) => <TableRow key={t.id} level={2}>{row(t)}</TableRow>)}
        </TableBody>
      </Table>
    </TableContainer>
  );
}
export const GroupedHeader: Story = { render: () => <Grouped /> };

const Notes = ({ least }: { least?: number }) => (
  <div style={{ inlineSize: 420 }}>
    <Table>
      <TableHead>
        <TableRow>
          <TableHeaderCell minWidth={least}>Note</TableHeaderCell>
          <TableHeaderCell>Reference</TableHeaderCell>
        </TableRow>
      </TableHead>
      <TableBody>
        <TableRow>
          <TableCell wrap="anywhere">Settles on the second business day</TableCell>
          <TableCell numeric>DE89 3704 0044 0532 0130 00 / 2027-01-04</TableCell>
        </TableRow>
      </TableBody>
    </Table>
  </div>
);
/** No handle: `minWidth` keeps a column's room in the auto layout, below. */
export const LeastWidth: Story = {
  render: () => (
    <Stack gap={24}>
      <Notes />
      <Notes least={160} />
    </Stack>
  ),
};
