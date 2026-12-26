import { describe, it, expect, beforeEach } from "vitest";
import { act, fireEvent, render } from "@testing-library/react";
import { Profiler, createRef, memo, useState } from "react";
import type { ProfilerOnRenderCallback, ReactElement } from "react";
import { Table } from "./Table.js";
import type { TableSortState } from "./Table.js";
import { TableHead } from "./TableHead.js";
import { TableBody } from "./TableBody.js";
import { TableRow } from "./TableRow.js";
import { TableCell } from "./TableCell.js";
import type { TableCellProps } from "./TableCell.js";
import { TableHeaderCell } from "./TableHeaderCell.js";

/** D172 — a row renders only when something about that row changed.
 *
 * Each row is a consumer's `memo` component with a `Profiler` inside it, around
 * its `TableRow`. When the memo row bails out but something below it still
 * renders (a `TableRow` woken by a table context, a checkbox cell woken by the
 * row ids), the Profiler still reports an update. So the count below is the
 * number of rows in which anything rendered, not the number of memo bodies
 * that ran. */

const N = 1000;

interface Item { id: string; name: string; value: number }

const ITEMS: Item[] = Array.from({ length: N }, (_, i) => ({ id: `r${i}`, name: `Row ${i}`, value: i }));

/** Rows (by id) in which something rendered after mounting. */
const rendered = new Set<string>();
const onRender: ProfilerOnRenderCallback = (id, phase) => {
  if (phase !== "mount") rendered.add(id);
};

const Row = memo(function Row({ rowId, item, rowHeader }: { rowId: string; item: Item; rowHeader: boolean }) {
  return (
    <Profiler id={rowId} onRender={onRender}>
      <TableRow rowId={rowId}>
        <TableCell rowHeader={rowHeader}>{item.name}</TableCell>
        <TableCell numeric>{item.value}</TableCell>
      </TableRow>
    </Profiler>
  );
});

interface Controls {
  tick: () => void;
  setItems: (fn: (items: Item[]) => Item[]) => void;
  setSelected: (s: ReadonlySet<string>) => void;
  setSort: (s: TableSortState | null) => void;
}

/** A consumer that re-renders the table for reasons of its own. Its callbacks
 * are inline arrows, as most consumers write them, so they are new on every
 * render. */
function Harness({ selectable, rowHeader, controls }: { selectable: boolean; rowHeader: boolean; controls: Partial<Controls> }) {
  const [, setTick] = useState(0);
  const [items, setItems] = useState(ITEMS);
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const [sort, setSort] = useState<TableSortState | null>(null);
  controls.tick = () => setTick((t) => t + 1);
  controls.setItems = setItems;
  controls.setSelected = setSelected;
  controls.setSort = setSort;
  return (
    <Table
      size={32}
      sortable
      sort={sort}
      onSortChange={(s) => setSort(s)}
      selectable={selectable}
      selected={selected}
      onSelectionChange={(s) => setSelected(s)}
    >
      <TableHead>
        <TableRow>
          <TableHeaderCell sortKey="name">Name</TableHeaderCell>
          <TableHeaderCell sortKey="value" numeric>Value</TableHeaderCell>
        </TableRow>
      </TableHead>
      <TableBody>
        {items.map((item) => <Row key={item.id} rowId={item.id} item={item} rowHeader={rowHeader} />)}
      </TableBody>
    </Table>
  );
}

function mount(selectable: boolean, rowHeader = true) {
  const controls: Partial<Controls> = {};
  const utils = render(<Harness selectable={selectable} rowHeader={rowHeader} controls={controls} />);
  rendered.clear();
  return { ...utils, c: controls as Controls };
}

function step(fn: () => void): number {
  rendered.clear();
  act(fn);
  return rendered.size;
}

describe(`Table renders (${N} memo rows)`, () => {
  beforeEach(() => rendered.clear());

  for (const selectable of [false, true]) {
    const kind = selectable ? "selectable" : "plain";

    it(`${kind}: no row renders when the table renders and nothing about the rows changed`, () => {
      const { c } = mount(selectable);
      expect(step(() => c.tick())).toBe(0);
    });

    it(`${kind}: only the changed row renders when one row's data changes`, () => {
      const { c } = mount(selectable);
      const count = step(() => c.setItems((items) => items.map((it, i) => (i === 500 ? { ...it, value: -1 } : it))));
      expect(count).toBe(1);
      expect([...rendered]).toEqual(["r500"]);
    });

    it(`${kind}: no row renders when the sort changes and the rows move`, () => {
      const { c } = mount(selectable);
      const count = step(() => {
        c.setSort({ key: "value", direction: "desc" });
        c.setItems((items) => [...items].reverse());
      });
      expect(count).toBe(0);
    });
  }

  it("selectable: selecting one row renders that row only", () => {
    const { c, container } = mount(true);
    expect(step(() => c.setSelected(new Set(["r7"])))).toBe(1);
    expect([...rendered]).toEqual(["r7"]);
    const row = container.querySelector('tr[data-row-id="r7"]')!;
    expect(row.hasAttribute("data-selected")).toBe(true);
    expect((row.querySelector('input[type="checkbox"]') as HTMLInputElement).checked).toBe(true);
  });

  it("selectable: selecting every row renders every row", () => {
    const { c } = mount(true);
    expect(step(() => c.setSelected(new Set(ITEMS.map((it) => it.id))))).toBe(N);
  });

  it("selectable: adding a row renders only that row when rows are named by a row header", () => {
    const { c } = mount(true);
    const count = step(() => c.setItems((items) => [{ id: "new", name: "New", value: 0 }, ...items]));
    expect([...rendered]).toEqual(["new"]);
    expect(count).toBe(1);
  });

  it("selectable: a row named by its position renders when its position changes", () => {
    const { c, container } = mount(true, false);
    const label = (id: string) =>
      container.querySelector(`tr[data-row-id="${id}"] input[type="checkbox"]`)!.getAttribute("aria-label");
    expect(label("r0")).toBe("Select row 1");
    const count = step(() => c.setItems((items) => [{ id: "new", name: "New", value: 0 }, ...items]));
    // Every existing row moved down one, so every name changed. The new row
    // renders once more too: it learns its position after it mounts (D181).
    expect(count).toBe(N + 1);
    expect(label("new")).toBe("Select row 1");
    expect(label("r0")).toBe("Select row 2");
  });
});

/** The same rows with a detail each (D200): the element is the same on every
 * render, as a memo row's would be. */
const DETAIL = <p>detail</p>;
const OpenRow = memo(function OpenRow({ rowId, item }: { rowId: string; item: Item }) {
  return (
    <Profiler id={rowId} onRender={onRender}>
      <TableRow rowId={rowId} detail={DETAIL}>
        <TableCell rowHeader>{item.name}</TableCell>
        <TableCell numeric>{item.value}</TableCell>
      </TableRow>
    </Profiler>
  );
});

function mountOpen(selectable = false) {
  const c = {} as { tick: () => void; setOpen: (s: ReadonlySet<string>) => void; setSelected: (s: ReadonlySet<string>) => void; setItems: Controls["setItems"] };
  function Open() {
    const [, setTick] = useState(0);
    const [items, setItems] = useState(ITEMS);
    const [open, setOpen] = useState<ReadonlySet<string>>(new Set());
    const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
    Object.assign(c, { tick: () => setTick((t) => t + 1), setItems, setOpen, setSelected });
    return (
      <Table expandable expanded={open} onExpandedChange={(s) => setOpen(s)} selectable={selectable} selected={selected} onSelectionChange={(s) => setSelected(s)}>
        <TableHead><TableRow><TableHeaderCell>Name</TableHeaderCell><TableHeaderCell numeric>Value</TableHeaderCell></TableRow></TableHead>
        <TableBody>{items.map((item) => <OpenRow key={item.id} rowId={item.id} item={item} />)}</TableBody>
      </Table>
    );
  }
  const utils = render(<Open />);
  rendered.clear();
  return { ...utils, c };
}

describe(`Table renders with rows that open (${N} memo rows, D200)`, () => {
  beforeEach(() => rendered.clear());

  it("no row renders when the table renders, open rows or not", () => {
    const { c } = mountOpen();
    expect(step(() => c.tick())).toBe(0);
    step(() => c.setOpen(new Set(["r7", "r8"])));
    expect(step(() => c.tick())).toBe(0);
  });

  it("opening a row renders that row only", () => {
    const { c, container } = mountOpen();
    step(() => c.setOpen(new Set(["r7"])));
    expect([...rendered]).toEqual(["r7"]);
    expect(container.querySelectorAll("[data-psi-table-detail]")).toHaveLength(1);
    step(() => c.setOpen(new Set(["r7", "r9"])));
    expect([...rendered]).toEqual(["r9"]);
  });

  it("selecting an open table's row renders that row only", () => {
    const { c } = mountOpen(true);
    step(() => c.setOpen(new Set(["r7"])));
    step(() => c.setSelected(new Set(["r9"])));
    expect([...rendered]).toEqual(["r9"]);
  });

  it("a new row renders alone when rows are named by a row header", () => {
    const { c } = mountOpen();
    step(() => c.setItems((items) => [{ id: "new", name: "New", value: 0 }, ...items]));
    expect([...rendered]).toEqual(["new"]);
  });
});

/** D212 — what a plain cell hands to React. A text in a list of children costs a node
 * of its own, and a ref is filled and emptied, for every cell of a large table. */
describe("a cell's own work", () => {
  let element: ReactElement<{ children?: unknown; ref?: unknown }>;
  function Cell(props: TableCellProps) {
    element = TableCell(props) as typeof element;
    return element;
  }
  const show = (props: TableCellProps) =>
    render(<Table aria-label="T"><TableBody><TableRow><Cell {...props} /></TableRow></TableBody></Table>);

  it("text alone is the cell's only child, and no ref is filled", () => {
    show({ children: "EUR" });
    expect(element.props.children).toBe("EUR");
    expect(element.props.ref).toBeUndefined();
    show({ children: 12, numeric: true, tone: "up", bar: 0.5 });
    expect(element.props.children).toBe(12);
    expect(element.props.ref).toBeUndefined();
  });

  it("a cell with flash or a ref of the app's fills one", () => {
    show({ children: 12, flash: 12 });
    expect(element.props.ref).toBeTypeOf("function");
    const ref = createRef<HTMLTableCellElement>();
    show({ children: "EUR", ref });
    expect(ref.current?.tagName).toBe("TD");
  });
});

/** D220: the keys work on the page, and a pinned cell gets its place from the
 * table's own custom properties. */
describe(`Table renders with grid and pinned columns (${N} memo rows, D220)`, () => {
  const columns = [{ id: "name", visible: true, pinned: "start" as const }, { id: "value", visible: true, width: 90 }];
  const controls: { set?: (fn: (items: Item[]) => Item[]) => void; tick?: () => void } = {};
  function Harness() {
    const [items, setItems] = useState(ITEMS);
    const [, setTick] = useState(0);
    const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
    controls.set = setItems;
    controls.tick = () => setTick((t) => t + 1);
    return (
      <Table grid columns={columns} selectable selected={selected} onSelectionChange={setSelected}>
        <TableHead>
          <TableRow><TableHeaderCell>Name</TableHeaderCell><TableHeaderCell>Value</TableHeaderCell></TableRow>
        </TableHead>
        <TableBody>{items.map((item) => <Row key={item.id} rowId={item.id} item={item} rowHeader />)}</TableBody>
      </Table>
    );
  }
  const press = (key: string, init = {}) => fireEvent.keyDown(document.activeElement!, { key, ...init });

  it("a move renders no row; a change, a new order and a selection render what they did", () => {
    const { container } = render(<Harness />);
    act(() => container.querySelector<HTMLElement>("[data-psi-table-grid-edge]")!.focus());
    expect(step(() => ["ArrowDown", "ArrowRight", "ArrowDown", "End", "Home"].forEach((k) => press(k)))).toBe(0);
    expect(step(() => controls.tick!())).toBe(0);
    press("ArrowRight");
    const cell = document.activeElement;
    expect(cell!.closest("tr")!.dataset.rowId).toBe("r2");
    expect(step(() => controls.set!((items) => items.map((it) => (it.id === "r2" ? { ...it, value: -1 } : it))))).toBe(1);
    expect(step(() => controls.set!((items) => [...items].reverse()))).toBe(0);
    expect(document.activeElement).toBe(cell);
    expect(step(() => press(" ", { shiftKey: true }))).toBe(1);
    expect([...rendered]).toEqual(["r2"]);
  });
});
