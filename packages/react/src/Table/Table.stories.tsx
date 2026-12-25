import React from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { Table } from "./Table.js";
import { TableHead } from "./TableHead.js";
import { TableBody } from "./TableBody.js";
import { TableRow } from "./TableRow.js";
import { TableCell } from "./TableCell.js";
import { TableHeaderCell } from "./TableHeaderCell.js";
import { TableCaption } from "./TableCaption.js";
import { Count } from "../Count/Count.js";
import { TableContainer } from "./TableContainer.js";
import { TableSortMark } from "./TableSortMark.js";
import { Button } from "../Button/Button.js";
import { StatusTag } from "../StatusTag/StatusTag.js";
import { Tag } from "../Tag/Tag.js";
import type { TableSize, TableSortState } from "./Table.js";

const meta: Meta<typeof Table> = { title: "Data/Table", component: Table };
export default meta;
type Story = StoryObj<typeof Table>;

const ROWS = [
  { id: "t1", date: "2026-08-05", payee: "Acme Corp", amount: "1,240.00" },
  { id: "t2", date: "2026-08-06", payee: "Globex", amount: "98.50" },
  { id: "t3", date: "2026-08-07", payee: "Initech", amount: "12,004.25" },
];

const PAYEES = ["Acme Corp", "Globex", "Initech", "Umbrella Holdings", "Stark Industries"];
const CATEGORIES = ["Software", "Travel", "Office supplies", "Consulting", "Hardware"];
/** 20 rows, enough to scroll a 240px region. Fixed strings: no locale formatting in a baseline. */
const MANY = Array.from({ length: 20 }, (_, i) => ({
  id: `m${i + 1}`,
  date: `2026-08-${String(i + 1).padStart(2, "0")}`,
  payee: PAYEES[i % PAYEES.length],
  category: CATEGORIES[i % CATEGORIES.length],
  reference: `INV-2026-${String(4100 + i * 7)}`,
  amount: `${(i * 1371 + 98).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",")}.50`,
}));

/** Scrolls an element once on mount, so a baseline shows the scrolled state. */
function useScrolledTo(top: number, left = 0) {
  const ref = React.useRef<HTMLDivElement>(null);
  React.useLayoutEffect(() => {
    if (!ref.current) return;
    ref.current.scrollTop = top;
    ref.current.scrollLeft = left;
  }, [top, left]);
  return ref;
}

function ManyRows({ wide }: { wide?: boolean }) {
  const nowrap = wide ? { style: { whiteSpace: "nowrap" as const } } : {};
  return (
    <>
      <TableHead>
        <TableRow>
          <TableHeaderCell sortKey="date">Date</TableHeaderCell>
          <TableHeaderCell sortKey="payee">Payee</TableHeaderCell>
          {wide && <TableHeaderCell>Category</TableHeaderCell>}
          {wide && <TableHeaderCell>Reference</TableHeaderCell>}
          <TableHeaderCell sortKey="amount" numeric>Amount</TableHeaderCell>
        </TableRow>
      </TableHead>
      <TableBody>
        {MANY.map((r) => (
          <TableRow key={r.id}>
            <TableCell {...nowrap}>{r.date}</TableCell>
            <TableCell {...nowrap}>{r.payee}</TableCell>
            {wide && <TableCell {...nowrap}>{r.category}</TableCell>}
            {wide && <TableCell {...nowrap}>{r.reference}</TableCell>}
            <TableCell numeric>{r.amount}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </>
  );
}

function Demo({ size }: { size?: TableSize }) {
  const [sort, setSort] = React.useState<TableSortState | null>({ key: "date", direction: "asc" });
  const [selected, setSelected] = React.useState<ReadonlySet<string>>(new Set(["t2"]));
  return (
    <Table
      size={size}
      sortable
      selectable
      sort={sort}
      onSortChange={setSort}
      selected={selected}
      onSelectionChange={setSelected}
    >
      <TableHead>
        <TableRow>
          <TableHeaderCell sortKey="date">Date</TableHeaderCell>
          <TableHeaderCell sortKey="payee">Payee</TableHeaderCell>
          <TableHeaderCell sortKey="amount" numeric>Amount</TableHeaderCell>
        </TableRow>
      </TableHead>
      <TableBody>
        {ROWS.map((r) => (
          <TableRow key={r.id} rowId={r.id} selectLabel={`Select ${r.date} ${r.payee}`}>
            <TableCell>{r.date}</TableCell>
            <TableCell>{r.payee}</TableCell>
            <TableCell numeric>{r.amount}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

/** D174 — the compact row: 24px with 12/16 text. */
export const Size24: Story = { render: () => <Demo size={24} /> };
export const Size32: Story = { render: () => <Demo size={32} /> };
export const Size40: Story = { render: () => <Demo size={40} /> };
export const Size48: Story = { render: () => <Demo size={48} /> };
/** D126 — a bare, sortable table directly in a scrolling region (like
 * AppShell's <main>), scrolled by 200px: the header stays at the region's
 * top. Sortable so its tab stops are Psi's sort buttons: a scroller with no
 * focusable content becomes a tab stop itself in Chromium, drawn with the
 * browser's ring. (The sortKeys are inert in InContainer, which is not
 * sortable.) */
export const Sticky: Story = {
  render: function StickyStory() {
    const ref = useScrolledTo(200);
    const [sort, setSort] = React.useState<TableSortState | null>({ key: "date", direction: "asc" });
    return (
      <div ref={ref} data-testid="sticky-region" style={{ blockSize: 240, overflow: "auto" }}>
        <Table stickyHeader sortable sort={sort} onSortChange={setSort}>
          <ManyRows />
        </Table>
      </div>
    );
  },
};

/** D126 — a wide table in a TableContainer, 320px wide and capped at 240px,
 * scrolled both ways: the header sticks to the container's top, and the
 * frame and its corners stay put while the content moves under them. */
export const InContainer: Story = {
  render: function InContainerStory() {
    const ref = useScrolledTo(200, 120);
    return (
      <div style={{ inlineSize: 320 }}>
        <TableContainer ref={ref} maxBlockSize={240}>
          <Table stickyHeader>
            <TableCaption>Payments</TableCaption>
            <ManyRows wide />
          </Table>
        </TableContainer>
      </div>
    );
  },
};
export const Empty: Story = {
  render: () => (
    <Table>
      <TableHead><TableRow><TableHeaderCell>Date</TableHeaderCell><TableHeaderCell numeric>Amount</TableHeaderCell></TableRow></TableHead>
      <TableBody>{null}</TableBody>
    </Table>
  ),
};

/** D85 — a token-paged list: a caption that names the table and states the
 * range (focus moves to it after a page change), a row header naming each
 * row, and an empty-state row spanning the columns with `colSpan`. */
export const WithCaption: Story = {
  render: () => (
    <Table>
      <TableCaption detail="Rows 51–100 of more than 100,000" tabIndex={-1}>
        Applications
      </TableCaption>
      <TableHead>
        <TableRow>
          <TableHeaderCell>Id</TableHeaderCell>
          <TableHeaderCell>Applicant</TableHeaderCell>
          <TableHeaderCell numeric>Amount</TableHeaderCell>
        </TableRow>
      </TableHead>
      <TableBody>
        {ROWS.map((r, i) => (
          <TableRow key={r.id}>
            <TableCell rowHeader>APP-{1042 + i}</TableCell>
            <TableCell>{r.payee}</TableCell>
            <TableCell numeric>{r.amount}</TableCell>
          </TableRow>
        ))}
        <TableRow>
          <TableCell colSpan={3}>No more applications match these filters.</TableCell>
        </TableRow>
      </TableBody>
    </Table>
  ),
};

/** A count after the table's name (D204). */
export const CaptionCount: Story = {
  render: () => (
    <Table>
      <TableCaption count={<Count value={238} />} detail="Newest first">Applications</TableCaption>
      <TableBody>
        {ROWS.map((r, i) => (
          <TableRow key={r.id}>
            <TableCell rowHeader>APP-{1042 + i}</TableCell>
            <TableCell>{r.payee}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  ),
};

const PARTS = [
  { title: "Identity", rows: [["Legal name", "Matches the register", "3"], ["Registered address", "The register shows a second address, in another country, that the form leaves out", "12"]] },
  { title: "Ownership", rows: [["Shareholders above 25%", "Named", "1"], ["UltimateBeneficialOwnerDeclarationReference", "Missing", "104"]] },
];

/** D181 — a fixed layout: two tables with the same header widths share one
 * column grid, whatever their rows hold. A long word breaks inside its cell. */
export const ColumnWidths: Story = {
  render: () => (
    <div style={{ display: "grid", gap: 24, inlineSize: 640 }}>
      {PARTS.map((part) => (
        <Table key={part.title} layout="fixed" selectable selected={new Set([part.rows[0][0]])} onSelectionChange={() => {}}>
          <TableCaption>{part.title}</TableCaption>
          <TableHead>
            <TableRow>
              <TableHeaderCell width="35%">Requirement</TableHeaderCell>
              <TableHeaderCell>Finding</TableHeaderCell>
              <TableHeaderCell width={96} numeric>Pages</TableHeaderCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {part.rows.map(([name, finding, pages]) => (
              <TableRow key={name} rowId={name}>
                <TableCell rowHeader>{name}</TableCell>
                <TableCell>{finding}</TableCell>
                <TableCell numeric>{pages}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      ))}
    </div>
  ),
};

/** D181 — two header rows, sticky, scrolled by 200px: the second row stays
 * under the first, and the select-all cell spans both. The widths are in a
 * colgroup, whose first, empty col is the checkbox column's. */
export const TwoRowHeader: Story = {
  render: function TwoRowHeaderStory() {
    const ref = useScrolledTo(200);
    const [selected, setSelected] = React.useState<ReadonlySet<string>>(new Set(["m6"]));
    return (
      <div ref={ref} data-testid="sticky-region" style={{ blockSize: 280, overflow: "auto" }}>
        <Table layout="fixed" stickyHeader selectable selected={selected} onSelectionChange={setSelected}>
          <colgroup>
            <col />
            <col style={{ width: 120 }} />
            <col style={{ width: 200 }} />
            <col />
            <col style={{ width: 160 }} />
            <col style={{ width: 120 }} />
          </colgroup>
          <TableHead>
            <TableRow>
              <TableHeaderCell rowSpan={2}>Date</TableHeaderCell>
              <TableHeaderCell colSpan={2}>Supplier</TableHeaderCell>
              <TableHeaderCell colSpan={2}>Invoice</TableHeaderCell>
            </TableRow>
            <TableRow>
              <TableHeaderCell>Payee</TableHeaderCell>
              <TableHeaderCell>Category</TableHeaderCell>
              <TableHeaderCell>Reference</TableHeaderCell>
              <TableHeaderCell numeric>Amount</TableHeaderCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {MANY.map((r) => (
              <TableRow key={r.id} rowId={r.id}>
                <TableCell>{r.date}</TableCell>
                <TableCell rowHeader>{r.payee}</TableCell>
                <TableCell>{r.category}</TableCell>
                <TableCell>{r.reference}</TableCell>
                <TableCell numeric>{r.amount}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    );
  },
};

/** D181 — a sort Table does not own, by two columns at once: the caller's
 * `aria-sort` stays, and `TableSortMark` draws the arrow. */
export const OwnSort: Story = {
  render: () => (
    <Table>
      <TableHead>
        <TableRow>
          <TableHeaderCell aria-sort="ascending">Payee <TableSortMark direction="asc" /> 1</TableHeaderCell>
          <TableHeaderCell aria-sort="descending" numeric>Amount <TableSortMark direction="desc" /> 2</TableHeaderCell>
          <TableHeaderCell aria-sort="none">Date <TableSortMark /></TableHeaderCell>
        </TableRow>
      </TableHead>
      <TableBody>
        {ROWS.map((r) => (
          <TableRow key={r.id}>
            <TableCell>{r.payee}</TableCell>
            <TableCell numeric>{r.amount}</TableCell>
            <TableCell>{r.date}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  ),
};

/** D212 — values that are no longer current. The line reaches the text and the tags
 * of a struck cell, and not its button; the cell that names the row stays. */
export const Struck: Story = {
  render: () => (
    <Table aria-label="Steps">
      <TableHead>
        <TableRow>
          <TableHeaderCell>Step</TableHeaderCell>
          <TableHeaderCell>Command</TableHeaderCell>
          <TableHeaderCell>State</TableHeaderCell>
          <TableHeaderCell numeric>Bytes</TableHeaderCell>
          <TableHeaderCell numeric>Change</TableHeaderCell>
        </TableRow>
      </TableHead>
      <TableBody>
        <TableRow>
          <TableCell rowHeader>1</TableCell>
          <TableCell>Select the application</TableCell>
          <TableCell><StatusTag status="success">Passed</StatusTag></TableCell>
          <TableCell numeric>1,204</TableCell>
          <TableCell numeric tone="up">+0.12</TableCell>
        </TableRow>
        <TableRow>
          <TableCell rowHeader>2</TableCell>
          <TableCell struck wrap="anywhere">Read the card <Button size={24} variant="ghost">Copy</Button></TableCell>
          <TableCell struck><StatusTag status="success">Passed</StatusTag> <Tag>Manual</Tag> <Count value={2} tone="attention" label="2 notes" /></TableCell>
          <TableCell struck numeric>980</TableCell>
          <TableCell struck numeric tone="down">−0.31</TableCell>
        </TableRow>
        <TableRow>
          <TableCell rowHeader struck struckLabel="Withdrawn:">3</TableCell>
          <TableCell struck struckLabel="Withdrawn:">Write the record</TableCell>
          <TableCell>None</TableCell>
          <TableCell struck struckLabel="Withdrawn:" numeric bar={0.4}>40%</TableCell>
          <TableCell numeric>0.00</TableCell>
        </TableRow>
      </TableBody>
    </Table>
  ),
};
