import React from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { Button } from "../Button/Button.js";
import { DescriptionItem } from "../DescriptionList/DescriptionItem.js";
import { DescriptionList } from "../DescriptionList/DescriptionList.js";
import { Table } from "./Table.js";
import type { TableProps, TableSortState } from "./Table.js";
import { TableBody } from "./TableBody.js";
import { TableCaption } from "./TableCaption.js";
import { TableCell } from "./TableCell.js";
import { TableContainer } from "./TableContainer.js";
import { TableHead } from "./TableHead.js";
import { TableHeaderCell } from "./TableHeaderCell.js";
import { TableRow } from "./TableRow.js";

/** D200 — rows that open in place, several sorted columns, a header that sorts
 * one way, and a table in a table. */
const meta: Meta<typeof Table> = { title: "Data/Table rows", component: Table };
export default meta;
type Story = StoryObj<typeof Table>;

const TRADES = [
  { id: "T-1041", desk: "Rates", trader: "Mira Holm", amount: "1,240,000", legs: ["Pay fixed", "Receive floating"] },
  { id: "T-1042", desk: "Credit", trader: "Jon Abara", amount: "98,500", legs: [] },
  { id: "T-1043", desk: "Rates", trader: "Ana Ruiz", amount: "12,004,250", legs: ["Near", "Far"] },
  { id: "T-1044", desk: "Equity", trader: "Wei Lin", amount: "560,000", legs: ["Single"] },
];

const facts = (t: (typeof TRADES)[number]) => (
  <DescriptionList>
    <DescriptionItem term="Trader">{t.trader}</DescriptionItem>
    <DescriptionItem term="Legs">{t.legs.join(", ")}</DescriptionItem>
  </DescriptionList>
);

function Open({ initial, detail = facts, select = false, ...props }: Partial<TableProps> & { initial: string[]; select?: boolean; detail?: typeof facts }) {
  const [expanded, setExpanded] = React.useState<ReadonlySet<string>>(new Set(initial));
  const [selected, setSelected] = React.useState<ReadonlySet<string>>(new Set(select ? ["T-1043"] : []));
  return (
    <Table
      expandable
      expanded={expanded}
      onExpandedChange={setExpanded}
      {...(select && { selectable: true, selected, onSelectionChange: setSelected })}
      {...props}
    >
      <TableHead>
        <TableRow>
          <TableHeaderCell>Trade</TableHeaderCell>
          <TableHeaderCell>Desk</TableHeaderCell>
          <TableHeaderCell numeric>Amount</TableHeaderCell>
        </TableRow>
      </TableHead>
      <TableBody>
        {TRADES.map((t) => (
          <TableRow key={t.id} rowId={t.id} detail={t.legs.length > 0 && detail(t)}>
            <TableCell rowHeader>{t.id}</TableCell>
            <TableCell>{t.desk}</TableCell>
            <TableCell numeric>{t.amount}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

/** Two rows open; the second has no detail, so it has no button. */
export const OpenRows: Story = { render: () => <Open aria-label="Trades" initial={["T-1041", "T-1044"]} /> };

/** After a checkbox column, with a selected row open. */
export const OpenAndSelected: Story = { render: () => <Open aria-label="Trades" select initial={["T-1043"]} /> };

/** A 24 row is 24px with the button in it. */
export const OpenSize24: Story = { render: () => <Open aria-label="Trades" size={24} select initial={["T-1041"]} /> };

/** One at a time: keep only the last id. */
function OneAtATime() {
  const [open, setOpen] = React.useState<ReadonlySet<string>>(new Set());
  return (
    <Open
      aria-label="Trades"
      initial={[]}
      expandAll={false}
      expanded={open}
      onExpandedChange={(next) => setOpen(new Set([...next].slice(-1)))}
    />
  );
}
export const OneOpen: Story = { tags: ["no-vr"], render: () => <OneAtATime /> };

const LEGS = ["Notional", "Currency", "Fixing", "Counterparty", "Settlement", "Reference"];

const legs = (t: (typeof TRADES)[number]) => (
  <TableContainer aria-label={`Legs of ${t.id}`}>
    <Table size={24}>
      <TableHead>
        <TableRow>
          <TableHeaderCell>Leg</TableHeaderCell>
          {LEGS.map((h) => <TableHeaderCell key={h}>{h}</TableHeaderCell>)}
        </TableRow>
      </TableHead>
      <TableBody>
        {t.legs.map((leg) => (
          <TableRow key={leg}>
            <TableCell rowHeader style={{ whiteSpace: "nowrap" }}>{leg}</TableCell>
            {LEGS.map((h) => <TableCell key={h} style={{ whiteSpace: "nowrap" }}>{`${h} of ${leg}`}</TableCell>)}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  </TableContainer>
);

function Wide() {
  const [open, setOpen] = React.useState<ReadonlySet<string>>(new Set(["T-1041"]));
  const ref = React.useRef<HTMLDivElement>(null);
  React.useLayoutEffect(() => {
    if (ref.current) ref.current.scrollLeft = 200;
  }, []);
  return (
    <TableContainer ref={ref} style={{ maxInlineSize: 560 }}>
      <Table expandable expanded={open} onExpandedChange={setOpen}>
        <TableCaption sticky detail="4 trades, all desks">Trades</TableCaption>
        <TableHead>
          <TableRow>
            <TableHeaderCell>Trade</TableHeaderCell>
            {LEGS.map((h) => <TableHeaderCell key={h}>{h}</TableHeaderCell>)}
          </TableRow>
        </TableHead>
        <TableBody>
          {TRADES.map((t) => (
            <TableRow key={t.id} rowId={t.id} detail={t.legs.length > 0 && legs(t)}>
              <TableCell rowHeader>{t.id}</TableCell>
              {LEGS.map((h) => <TableCell key={h} style={{ whiteSpace: "nowrap" }}>{`${h}, ${t.desk}`}</TableCell>)}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
}

/** Scrolled 200px: the caption and the open row's detail stay in view, and the
 * table in the detail scrolls by itself. */
export const WideOpen: Story = { render: () => <Wide /> };

/** A table of another size in a cell, with none of the outer one's looks. */
export const InACell: Story = {
  render: () => (
    <Table size={48} stickyHeader aria-label="Trades">
      <TableHead>
        <TableRow><TableHeaderCell>Trade</TableHeaderCell><TableHeaderCell numeric>Legs</TableHeaderCell></TableRow>
      </TableHead>
      <TableBody>
        <TableRow>
          <TableCell rowHeader>T-1041</TableCell>
          <TableCell numeric style={{ paddingBlock: 8 }}>
            <Table size={24} aria-label="Legs of T-1041">
              <TableHead><TableRow><TableHeaderCell>Leg</TableHeaderCell><TableHeaderCell numeric>Amount</TableHeaderCell></TableRow></TableHead>
              <TableBody>
                <TableRow><TableCell rowHeader>Near</TableCell><TableCell numeric>620,000</TableCell></TableRow>
                <TableRow><TableCell rowHeader>Far</TableCell><TableCell numeric>620,000</TableCell></TableRow>
              </TableBody>
            </Table>
          </TableCell>
        </TableRow>
      </TableBody>
    </Table>
  ),
};

function Sorting({ initial }: { initial: TableSortState[] }) {
  const [sorts, setSorts] = React.useState(initial);
  const rows = React.useMemo(
    () =>
      [...TRADES].sort((a, b) => {
        for (const { key, direction } of sorts) {
          const by = key === "amount"
            ? Number(a.amount.replace(/,/g, "")) - Number(b.amount.replace(/,/g, ""))
            : String(a[key as "id" | "desk"]).localeCompare(String(b[key as "id" | "desk"]), "en");
          if (by !== 0) return direction === "asc" ? by : -by;
        }
        return 0;
      }),
    [sorts],
  );
  return (
    <Table sortable sorts={sorts} onSortsChange={setSorts} aria-label="Trades">
      <TableHead>
        <TableRow>
          <TableHeaderCell sortKey="id">Trade</TableHeaderCell>
          <TableHeaderCell sortKey="desk">Desk</TableHeaderCell>
          <TableHeaderCell sortKey="amount" sortDirections={["desc", "asc"]} numeric>Amount</TableHeaderCell>
        </TableRow>
      </TableHead>
      <TableBody>
        {rows.map((t) => (
          <TableRow key={t.id} rowId={t.id}>
            <TableCell rowHeader>{t.id}</TableCell>
            <TableCell>{t.desk}</TableCell>
            <TableCell numeric>{t.amount}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

/** By desk, then by amount within a desk. */
export const SeveralSorts: Story = {
  render: () => <Sorting initial={[{ key: "desk", direction: "asc" }, { key: "amount", direction: "desc" }]} />,
};

/** One arrow on a column that sorts one way; the third press on Trade clears. */
function OneWay({ clears }: { clears: boolean }) {
  const [sort, setSort] = React.useState<TableSortState | null>({ key: "id", direction: "asc" });
  return (
    <Table sortable sort={sort} onSortChange={setSort} onSortClear={clears ? () => setSort(null) : undefined} aria-label="Trades">
      <TableHead>
        <TableRow>
          <TableHeaderCell sortKey="id">Trade</TableHeaderCell>
          <TableHeaderCell sortKey="desk" sortDirections={["asc"]}>Desk</TableHeaderCell>
          <TableHeaderCell sortKey="amount" sortDirections={["desc"]} numeric>Amount</TableHeaderCell>
        </TableRow>
      </TableHead>
      <TableBody>
        {TRADES.map((t) => (
          <TableRow key={t.id}><TableCell rowHeader>{t.id}</TableCell><TableCell>{t.desk}</TableCell><TableCell numeric>{t.amount}</TableCell></TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
export const OneWaySorts: Story = { render: () => <OneWay clears={false} /> };
export const BackToUnsorted: Story = { tags: ["no-vr"], render: () => <OneWay clears /> };

/** A subtle accent button on a plain and on a selected row. */
export const ButtonInRow: Story = {
  render: () => (
    <Table selectable selected={new Set(["T-1041"])} onSelectionChange={() => {}} aria-label="Trades">
      <TableBody>
        {TRADES.slice(0, 2).map((t) => (
          <TableRow key={t.id} rowId={t.id}>
            <TableCell rowHeader>{t.id}</TableCell>
            <TableCell><Button variant="accent-subtle" size={24}>Approve</Button></TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  ),
};
