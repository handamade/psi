import { render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { MockInstance } from "vitest";
import { Table } from "./Table.js";
import type { TableProps } from "./Table.js";
import type { TableColumn } from "./tableColumns.js";
import { TableBody } from "./TableBody.js";
import { TableCaption } from "./TableCaption.js";
import { TableCell } from "./TableCell.js";
import { TableHead } from "./TableHead.js";
import { TableHeaderCell } from "./TableHeaderCell.js";
import { TableRow } from "./TableRow.js";

/** D220. Where a pinned column stands is in table-grid.interaction.spec.ts. */

const col = (id: string, rest: Partial<TableColumn> = {}): TableColumn => ({ id, visible: true, ...rest });

function T({ cells = 3, caption, ...props }: { cells?: number; caption?: boolean } & Partial<TableProps>) {
  const each = Array.from({ length: cells }, (_, i) => i);
  return (
    <Table onSelectionChange={() => {}} onExpandedChange={() => {}} {...props}>
      {caption && <TableCaption>Trades</TableCaption>}
      <TableHead><TableRow>{each.map((i) => <TableHeaderCell key={i}>h{i}</TableHeaderCell>)}</TableRow></TableHead>
      <TableBody><TableRow rowId="a">{each.map((i) => <TableCell key={i}>{i}</TableCell>)}</TableRow></TableBody>
    </Table>
  );
}
const table = () => document.querySelector("table")!;
const pinned = () => table().getAttribute("data-psi-table-pinned");

let warn: MockInstance;
beforeEach(() => {
  warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({ width: 100, height: 40 } as DOMRect);
});
afterEach(() => vi.restoreAllMocks());

describe("Table columns: widths", () => {
  it("writes a colgroup after the caption, with a col for the checkbox and the open button", () => {
    render(<T caption selectable expandable columns={[col("a", { width: 120 }), col("x", { visible: false, width: 999 }), col("b"), col("c", { width: 80 })]} />);
    expect([...table().children].map((el) => el.tagName)).toEqual(["CAPTION", "COLGROUP", "THEAD", "TBODY"]);
    expect([...table().querySelectorAll("col")].map((c) => c.style.width)).toEqual(["", "", "120px", "", "80px"]);
  });

  it("writes none without a width, and keeps the body when the first width comes", () => {
    const { rerender } = render(<T columns={[col("a"), col("b"), col("c")]} />);
    expect(table().querySelector("colgroup")).toBeNull();
    const row = table().tBodies[0].rows[0];
    rerender(<T columns={[col("a", { width: 90 }), col("b"), col("c")]} />);
    expect(table().querySelectorAll("col")).toHaveLength(3);
    expect(table().tBodies[0].rows[0]).toBe(row);
  });

  it("keeps the rows when the list itself comes later, caption or not", () => {
    for (const caption of [true, false]) {
      const { rerender, unmount } = render(<T caption={caption} />);
      const row = table().tBodies[0].rows[0];
      rerender(<T caption={caption} columns={[col("a", { width: 90 }), col("b"), col("c")]} />);
      expect(table().querySelectorAll("col")).toHaveLength(3);
      expect(table().tBodies[0].rows[0]).toBe(row);
      unmount();
    }
  });
});

describe("Table columns: pinned", () => {
  it("holds nothing without a pinned column", () => {
    render(<T columns={[col("a"), col("b"), col("c")]} />);
    expect(pinned()).toBeNull();
    expect(table().hasAttribute("style")).toBe(false);
    expect(warn).not.toHaveBeenCalled();
  });

  it("holds the first ones, the checkbox and the open button with them, each after the ones before it", () => {
    render(<T selectable expandable columns={[col("a", { pinned: "start" }), col("b"), col("c")]} />);
    expect(pinned()).toBe("3");
    expect([1, 2, 3, 4].map((i) => table().style.getPropertyValue(`--_psi-table-pin-${i}`))).toEqual(["0px", "100px", "200px", ""]);
    expect([...table().tHead!.rows[0].cells].map((c) => c.getAttribute("data-psi-table-pinned"))).toEqual(["1", "2", "3 last", null, null]);
  });

  it("does not count a hidden column", () => {
    render(<T columns={[col("a", { pinned: "start" }), col("x", { visible: false }), col("b", { pinned: "start" }), col("c")]} />);
    expect(pinned()).toBe("2");
  });

  it("holds fewer when they would take more than 60% of what scrolls, in a scroller of the app's own too", () => {
    vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(300);
    const columns = [col("a", { pinned: "start" }), col("b", { pinned: "start" }), col("c")];
    render(<div style={{ overflow: "auto" }}><T columns={columns} /></div>);
    expect(pinned()).toBe("1");
  });

  it("lets go of everything when no column is pinned any more", () => {
    const { rerender } = render(<T columns={[col("a", { pinned: "start" }), col("b"), col("c")]} />);
    rerender(<T columns={[col("a"), col("b"), col("c")]} />);
    expect(pinned()).toBeNull();
    expect(table().querySelector("[data-psi-table-pinned]")).toBeNull();
    expect(table().style.getPropertyValue("--_psi-table-pin-1")).toBe("");
  });
});

describe("Table columns: development warnings", () => {
  const text = () => warn.mock.calls.map((c) => String(c[0])).join("\n");

  it("warns of a pinned column after one that is not", () => {
    render(<T columns={[col("a"), col("b", { pinned: "start" }), col("c")]} />);
    expect(text()).toContain('"b" comes after one that is not pinned');
  });

  it("warns past six", () => {
    render(<T cells={8} columns={Array.from({ length: 8 }, (_, i) => col(`c${i}`, i < 7 ? { pinned: "start" } : {}))} />);
    expect(pinned()).toBe("6");
    expect(text()).toContain('at most 6 columns can be pinned; "c6"');
  });

  it("warns when the list and the header do not agree, once", () => {
    const { rerender } = render(<T columns={[col("a"), col("b")]} />);
    rerender(<T columns={[col("a"), col("b")]} />);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(text()).toContain("2 visible entries and the header 3 columns");
  });

  it("warns of a group over pinned columns and others", () => {
    render(
      <Table columns={[col("a", { pinned: "start" }), col("b"), col("c")]}>
        <TableHead>
          <TableRow><TableHeaderCell colSpan={2}>Both</TableHeaderCell><TableHeaderCell>c</TableHeaderCell></TableRow>
          <TableRow><TableHeaderCell>a</TableHeaderCell><TableHeaderCell>b</TableHeaderCell><TableHeaderCell>c</TableHeaderCell></TableRow>
        </TableHead>
      </Table>,
    );
    expect(text()).toContain("covers pinned columns and others");
  });
});
