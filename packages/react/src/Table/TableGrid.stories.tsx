import React from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { AppShell } from "../AppShell/AppShell.js";
import { Banner } from "../Banner/Banner.js";
import { Button } from "../Button/Button.js";
import { Dialog } from "../Dialog/Dialog.js";
import { IconButton } from "../IconButton/IconButton.js";
import { Input } from "../Input/Input.js";
import { Menu } from "../Menu/Menu.js";
import { MenuItem } from "../Menu/MenuItem.js";
import { Stack } from "../Stack/Stack.js";
import { Text } from "../Text/Text.js";
import { IconClose, IconEdit } from "../icons/index.js";
import { Table } from "./Table.js";
import type { TableProps, TableSortState } from "./Table.js";
import type { TableColumn } from "./tableColumns.js";
import { TableHead } from "./TableHead.js";
import { TableBody } from "./TableBody.js";
import { TableRow } from "./TableRow.js";
import { TableCell } from "./TableCell.js";
import { TableHeaderCell } from "./TableHeaderCell.js";
import { TableCaption } from "./TableCaption.js";
import { TableContainer } from "./TableContainer.js";

/** D220: arrow keys from cell to cell, and columns that stay. */
const meta: Meta<typeof Table> = { title: "Data/Table grid", component: Table };
export default meta;
type Story = StoryObj<typeof Table>;

const PARTIES = ["Northwind Bank", "Contoso Capital", "Fabrikam Fund", "Tailspin Trust"];
const TRADERS = ["Ana Ruiz", "Wei Lin", "Omar Said"];
interface Trade { id: string; party: string; side: "Buy" | "Sell"; amount: number; rate: number; pnl: number; trader: string; settles: string }
const make = (n: number): Trade[] =>
  Array.from({ length: n }, (_, i) => ({
    id: `T-${1041 + i}`,
    party: PARTIES[i % 4],
    side: i % 3 === 0 ? "Sell" : "Buy",
    amount: ((i * 7919) % 90 + 10) * 100_000,
    rate: 1.08 + ((i * 31) % 97) / 10_000,
    pnl: ((i * 613) % 1900) - 900,
    trader: TRADERS[i % 3],
    settles: `${String((i % 27) + 1).padStart(2, "0")} Jan 2027`,
  }));

const COLUMNS: TableColumn[] = [
  { id: "id", visible: true, width: 96, pinned: "start" },
  { id: "party", visible: true, width: 152, pinned: "start" },
  { id: "side", visible: true, width: 88 },
  { id: "amount", visible: true, width: 128 },
  { id: "rate", visible: true, width: 104 },
  { id: "pnl", visible: true, width: 104 },
  { id: "trader", visible: true, width: 128 },
  { id: "settles", visible: true, width: 128 },
  { id: "do", visible: true, width: 96 },
];
const amount = new Intl.NumberFormat("en-GB");
/** A flash held still for the camera: the attribute is what Table sets itself. */
const held = { "data-psi-table-flash": "up" } as object;

const Row = React.memo(function Row({ t, still }: { t: Trade; still?: boolean }) {
  return (
    <TableRow rowId={t.id}>
      <TableCell rowHeader {...(still && t.id === "T-1044" && held)}>{t.id}</TableCell>
      <TableCell struck={still && t.id === "T-1046"}>{t.party}</TableCell>
      <TableCell tone={t.side === "Buy" ? "buy" : "sell"}>{t.side}</TableCell>
      <TableCell numeric flash={still ? undefined : t.amount}>{amount.format(t.amount)}</TableCell>
      <TableCell numeric>{t.rate.toFixed(4)}</TableCell>
      <TableCell numeric tone={t.pnl < 0 ? "down" : "up"}>{t.pnl < 0 ? `−${-t.pnl}` : `+${t.pnl}`}</TableCell>
      <TableCell>{t.trader}</TableCell>
      <TableCell>{t.settles}</TableCell>
      <TableCell><Button size={24} aria-label={`Close ${t.id}`}>Close</Button></TableCell>
    </TableRow>
  );
});

const Head = () => (
  <TableHead>
    <TableRow>
      <TableHeaderCell sortKey="id">Trade</TableHeaderCell>
      <TableHeaderCell>Counterparty</TableHeaderCell>
      <TableHeaderCell>Side</TableHeaderCell>
      <TableHeaderCell sortKey="amount" numeric>Amount</TableHeaderCell>
      <TableHeaderCell numeric>Rate</TableHeaderCell>
      <TableHeaderCell numeric>P&L</TableHeaderCell>
      <TableHeaderCell>Trader</TableHeaderCell>
      <TableHeaderCell>Settles</TableHeaderCell>
      <TableHeaderCell>Action</TableHeaderCell>
    </TableRow>
  </TableHead>
);

/** Presses keys as a person would, from the grid's Tab stop. */
function useStart(ref: React.RefObject<HTMLDivElement | null>, scroll: [number, number] | undefined, keys: string[] | undefined) {
  React.useEffect(() => {
    const box = ref.current!;
    if (keys) {
      box.querySelector<HTMLElement>("[data-psi-table-grid-edge]")!.focus();
      for (const key of keys) document.activeElement!.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
    }
    if (scroll) box.scrollTo({ left: scroll[0], top: scroll[1], behavior: "instant" });
    // Once, for the picture.
  }, []);
}

interface BlotterProps extends Partial<TableProps> {
  n?: number;
  still?: boolean;
  scroll?: [number, number];
  keys?: string[];
  inline?: number | string;
}

function Blotter({ n = 24, still, scroll, keys, inline = 640, ...props }: BlotterProps) {
  const [data, setData] = React.useState(() => make(n));
  const [selected, setSelected] = React.useState<ReadonlySet<string>>(new Set(["T-1045"]));
  const [sort, setSort] = React.useState<TableSortState | null>(null);
  const ref = React.useRef<HTMLDivElement>(null);
  useStart(ref, scroll, keys);
  const rows = React.useMemo(() => {
    if (!sort) return data;
    const sign = sort.direction === "asc" ? 1 : -1;
    return [...data].sort((a, b) => sign * (sort.key === "amount" ? a.amount - b.amount : a.id.localeCompare(b.id, "en")));
  }, [data, sort]);
  React.useEffect(() => {
    // For the behaviour specs: what a live feed does.
    const feed = window as unknown as { change: (by: number) => void; drop: (id: string) => void };
    let step = 0;
    feed.change = (by) => setData((d) => d.map((t, i) => (i % by === 0 ? { ...t, amount: ((++step * 7919) % 90 + 10) * 100_000 } : t)));
    feed.drop = (id) => setData((d) => d.filter((t) => t.id !== id));
  }, []);
  return (
    <TableContainer ref={ref} aria-label="Trades" maxBlockSize={320} style={{ maxInlineSize: inline }}>
      <Table
        grid
        columns={COLUMNS}
        layout="fixed"
        stickyHeader
        selectable
        selected={selected}
        onSelectionChange={setSelected}
        sortable
        sort={sort}
        onSortChange={setSort}
        style={{ inlineSize: 1066 }}
        {...props}
      >
        <Head />
        <TableBody>{rows.map((t) => <Row key={t.id} t={t} still={still} />)}</TableBody>
      </Table>
    </TableContainer>
  );
}

/** Scrolled both ways: the header, the checkbox and two columns stay. A selected
 * row, a flash and a struck value on the pinned cells. */
export const Pinned: Story = { render: () => <Blotter still scroll={[180, 60]} /> };

/** The same at 24px, as in a compact view. */
export const PinnedCompact: Story = { render: () => <div data-psi-density="compact"><Blotter still scroll={[180, 40]} /></div> };

/** The focused cell beside the pinned columns: scrolled clear of them. */
export const FocusedCell: Story = {
  render: () => <Blotter still n={6} keys={["ArrowDown", "End", "ArrowLeft", "ArrowLeft", "ArrowLeft"]} />,
};

export const FocusedCellCompact: Story = {
  render: () => <div data-psi-density="compact"><Blotter still n={6} keys={["ArrowDown", "End", "ArrowLeft", "ArrowLeft", "ArrowLeft"]} /></div>,
};

/** The focused cell in a pinned column, while the rest is scrolled. */
export const FocusedPinnedCell: Story = {
  render: () => <Blotter still n={6} keys={["ArrowRight", "ArrowRight", "ArrowDown"]} scroll={[180, 0]} />,
};

/** Right to left the pinned columns are on the right. */
export const PinnedRightToLeft: Story = { render: () => <div dir="rtl"><Blotter still n={6} scroll={[-180, 0]} /></div> };

/** Two columns do not fit in 60% of 300px, so only the first one stays. */
export const PinnedNarrow: Story = { render: () => <Blotter still n={6} inline={300} scroll={[60, 0]} /> };

/** With nothing pinned on it, the keys alone. For the behaviour specs. */
export const Keys: Story = {
  tags: ["no-vr"],
  render: () => (
    <Stack gap={16} align="start">
      <Input aria-label="Before" />
      <Blotter n={400} />
      <Input aria-label="After" />
    </Stack>
  ),
};

/** Without a TableContainer, in a scroller of the app's own that knows nothing of the pinned columns. */
export const OwnScroller: Story = {
  tags: ["no-vr"],
  render: () => (
    <div data-own-scroller="" style={{ overflow: "auto", blockSize: 320, inlineSize: 640 }}>
      <Table grid columns={COLUMNS} layout="fixed" stickyHeader aria-label="Trades" style={{ inlineSize: 1048 }}>
        <Head />
        <TableBody>{make(24).map((t) => <Row key={t.id} t={t} />)}</TableBody>
      </Table>
    </div>
  ),
};

/** Straight in an AppShell's main, whose sticky banner the header stops under (D225). */
export const UnderABanner: Story = {
  tags: ["no-vr"],
  render: () => (
    <AppShell stickyBanner banner={<Banner>Prices are delayed.</Banner>}>
      <Table grid stickyHeader aria-label="Trades">
        <Head />
        <TableBody>{make(60).map((t) => <Row key={t.id} t={t} />)}</TableBody>
      </Table>
    </AppShell>
  ),
};

const GROUPED: TableColumn[] = [
  { id: "id", visible: true, width: 110, pinned: "start" },
  { id: "party", visible: true, width: 150, pinned: "start" },
  ...["bid", "ask", "open", "high", "low"].map((id) => ({ id, visible: true, width: 130 })),
];

/** A group's cell stays when all of its columns do. */
export const PinnedGroups: Story = {
  render: function Groups() {
    const ref = React.useRef<HTMLDivElement>(null);
    useStart(ref, [120, 0], undefined);
    return (
      <TableContainer ref={ref} aria-label="Prices" style={{ maxInlineSize: 560 }}>
        <Table size={32} layout="fixed" columns={GROUPED} style={{ inlineSize: 910 }}>
          <TableHead>
            <TableRow>
              <TableHeaderCell colSpan={2} scope="colgroup">Trade</TableHeaderCell>
              <TableHeaderCell colSpan={2} scope="colgroup">Quote</TableHeaderCell>
              <TableHeaderCell colSpan={3} scope="colgroup">Day</TableHeaderCell>
            </TableRow>
            <TableRow>
              <TableHeaderCell>Id</TableHeaderCell>
              <TableHeaderCell>Counterparty</TableHeaderCell>
              {["Bid", "Ask", "Open", "High", "Low"].map((h) => <TableHeaderCell key={h} numeric>{h}</TableHeaderCell>)}
            </TableRow>
          </TableHead>
          <TableBody>
            {make(4).map((t) => (
              <TableRow key={t.id}>
                <TableCell rowHeader>{t.id}</TableCell>
                <TableCell>{t.party}</TableCell>
                {[1, 2, 3, 4, 5].map((k) => <TableCell key={k} numeric>{(t.rate + k / 1000).toFixed(4)}</TableCell>)}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
    );
  },
};

function Cells() {
  const [open, setOpen] = React.useState<ReadonlySet<string>>(new Set(["b"]));
  const [menu, setMenu] = React.useState<string | null>(null);
  const [log, setLog] = React.useState("");
  return (
    <Stack gap={12}>
      <TableContainer>
        <Table grid expandable expanded={open} onExpandedChange={setOpen}>
          <TableCaption>Orders</TableCaption>
          <TableHead>
            <TableRow>
              <TableHeaderCell>Order</TableHeaderCell>
              <TableHeaderCell>Amount</TableHeaderCell>
              <TableHeaderCell>Two buttons</TableHeaderCell>
              <TableHeaderCell>More</TableHeaderCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {["a", "b", "c"].map((id) => (
              <TableRow key={id} rowId={id} detail={<Button size={32}>Note on {id}</Button>}>
                <TableCell rowHeader>{id}</TableCell>
                <TableCell><Input size={32} aria-label={`Amount of ${id}`} defaultValue="1200" /></TableCell>
                <TableCell>
                  <IconButton size={32} variant="ghost" aria-label={`Edit ${id}`} onClick={() => setLog(`edit ${id}`)}><IconEdit /></IconButton>
                  <IconButton size={32} variant="ghost" aria-label={`Delete ${id}`} onClick={() => setLog(`delete ${id}`)}><IconClose /></IconButton>
                </TableCell>
                <TableCell>
                  <Menu open={menu === id} onClose={() => setMenu(null)} trigger={<Button size={32} onClick={() => setMenu(menu === id ? null : id)}>More of {id}</Button>}>
                    <MenuItem onSelect={() => setLog(`copy ${id}`)}>Copy</MenuItem>
                    <MenuItem onSelect={() => setLog(`send ${id}`)}>Send</MenuItem>
                  </Menu>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
      <Text data-log="">{log}</Text>
    </Stack>
  );
}

/** What is in a cell: a field, two buttons, a menu, a row that opens. */
export const InTheCells: Story = { render: () => <Cells /> };

/** Buttons that take the focus away: one that turns itself off, and one whose dialog
 * deletes the row. For the behaviour specs. */
export const Actions: Story = {
  tags: ["no-vr"],
  render: function Actions() {
    const [ids, setIds] = React.useState(["a", "b", "c", "d"]);
    const [filled, setFilled] = React.useState<readonly string[]>([]);
    const [asked, setAsked] = React.useState<string | null>(null);
    const [selected, setSelected] = React.useState<ReadonlySet<string>>(new Set());
    return (
      <Stack gap={12}>
        <Table grid aria-label="Orders" selectable selected={selected} onSelectionChange={setSelected}>
          <TableBody>
            {ids.map((id) => (
              <TableRow key={id} rowId={id}>
                <TableCell rowHeader>{id}</TableCell>
                <TableCell><Button size={32} disabled={filled.includes(id)} onClick={() => setFilled([...filled, id])}>Fill {id}</Button></TableCell>
                <TableCell><Button size={32} onClick={() => setAsked(id)}>Delete {id}</Button></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <Dialog
          open={asked !== null}
          onClose={() => setAsked(null)}
          title="Delete the order?"
          footer={<Button onClick={() => { setIds(ids.filter((id) => id !== asked)); setAsked(null); }}>Yes</Button>}
        >
          It cannot be brought back.
        </Dialog>
        <Text data-log="">{filled.join(" ")}</Text>
      </Stack>
    );
  },
};

/** `maxBlockSize="100%"` in a pane of 300px. */
export const FitsItsPane: Story = {
  render: () => (
    <div data-pane="" style={{ blockSize: 300, overflow: "auto", inlineSize: 420 }}>
      <TableContainer aria-label="Trades" maxBlockSize="100%">
        <Table stickyHeader size={32}>
          <TableHead><TableRow><TableHeaderCell>Trade</TableHeaderCell><TableHeaderCell>Counterparty</TableHeaderCell></TableRow></TableHead>
          <TableBody>{make(20).map((t) => <TableRow key={t.id}><TableCell rowHeader>{t.id}</TableCell><TableCell>{t.party}</TableCell></TableRow>)}</TableBody>
        </Table>
      </TableContainer>
    </div>
  ),
};
