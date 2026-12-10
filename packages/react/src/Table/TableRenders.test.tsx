import { describe, it, expect, beforeEach } from "vitest";
import { act, render } from "@testing-library/react";
import { Profiler, memo, useState } from "react";
import type { ProfilerOnRenderCallback } from "react";
import { Table } from "./Table.js";
import type { TableSortState } from "./Table.js";
import { TableHead } from "./TableHead.js";
import { TableBody } from "./TableBody.js";
import { TableRow } from "./TableRow.js";
import { TableCell } from "./TableCell.js";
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

/** Takes `rowId` itself, so `Table` can read the id off the element it is
 * given: a row component without it is invisible to select-all. */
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
    // mounts, which is not counted.
    expect(count).toBe(N);
    expect(label("new")).toBe("Select row 1");
    expect(label("r0")).toBe("Select row 2");
  });
});
