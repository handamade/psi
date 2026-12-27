import { act, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PsiProvider } from "../PsiProvider/PsiProvider.js";
import { Table } from "./Table.js";
import type { TableProps } from "./Table.js";
import { TableBody } from "./TableBody.js";
import { TableCell } from "./TableCell.js";
import { TableGroupRow } from "./TableGroupRow.js";
import type { TableGroupRowProps } from "./TableGroupRow.js";
import { TableHead } from "./TableHead.js";
import { TableHeaderCell } from "./TableHeaderCell.js";
import { TableRow } from "./TableRow.js";
import type { TableListRow } from "./tableList.js";

/** D221. */

const GROUPS: Record<string, string[]> = { EUR: ["e1", "e2"], USD: ["u1"] };
const press = (key: string, init: Record<string, unknown> = {}) => act(() => void fireEvent.keyDown(document.activeElement!, { key, ...init }));
const enter = () => act(() => document.querySelector<HTMLElement>("[data-psi-table-grid-edge]")!.focus());
/** The row's id and the cell's place, "*" when a control in it has the focus. */
const at = () => {
  const cell = document.activeElement!.closest<HTMLTableCellElement>("td, th")!;
  return `${cell.closest("tr")!.dataset.rowId ?? "head"},${cell.cellIndex}${cell === document.activeElement ? "" : "*"}`;
};
const row = (id: string) => document.querySelector<HTMLElement>(`[data-row-id="${id}"]`)!;

function Grouped({ inView = false, group, ...props }: Partial<TableProps> & { inView?: boolean; group?: Partial<TableGroupRowProps> }) {
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set(["EUR"]));
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const list: TableListRow[] = Object.entries(GROUPS).flatMap(([id, members]) => [{ id, group: true }, ...(open.has(id) ? members : [])]);
  const draw = (id: string) =>
    GROUPS[id] ? (
      <TableGroupRow
        key={id}
        rowId={id}
        label={id}
        count={GROUPS[id].length}
        open={open.has(id)}
        onOpenChange={(next) => setOpen(new Set(next ? [...open, id] : [...open].filter((o) => o !== id)))}
        {...group}
      >
        <TableCell numeric>10</TableCell>
        <TableCell />
      </TableGroupRow>
    ) : (
      <TableRow key={id} rowId={id} level={inView ? undefined : 2}>
        <TableCell rowHeader>{id}</TableCell>
        <TableCell numeric>5</TableCell>
        <TableCell>x</TableCell>
      </TableRow>
    );
  return (
    <Table rows={inView ? list : undefined} selected={selected} onSelectionChange={setSelected} {...props}>
      <TableHead>
        <TableRow>
          <TableHeaderCell>Name</TableHeaderCell>
          <TableHeaderCell numeric>Value</TableHeaderCell>
          <TableHeaderCell>Note</TableHeaderCell>
        </TableRow>
      </TableHead>
      <TableBody>{inView ? draw : list.map((r) => draw(typeof r === "string" ? r : r.id))}</TableBody>
    </Table>
  );
}

afterEach(() => vi.restoreAllMocks());

describe.each([["every row drawn", false], ["the rows in view", true]])("TableGroupRow, %s", (_, inView) => {
  it("is a button that says its name, its count and its state", () => {
    render(<Grouped inView={inView} />);
    const button = screen.getByRole("button", { name: "EUR 2 rows" });
    expect(button.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByRole("button", { name: "USD 1 row" }).getAttribute("aria-expanded")).toBe("false");
    expect(button.closest("th")!.getAttribute("scope")).toBe("row");
    fireEvent.click(button);
    expect(row("e1")).toBeNull();
    expect(button.getAttribute("aria-expanded")).toBe("false");
    expect(document.contains(button)).toBe(true);
  });

  it("says no levels in a table that is no grid", () => {
    render(<Grouped inView={inView} />);
    expect(screen.getByRole("table")).toBeTruthy();
    expect(document.querySelector("[aria-level], [aria-posinset], tr[aria-expanded]")).toBeNull();
  });

  it("makes a grid a treegrid, with the level of every row", () => {
    render(<Grouped inView={inView} grid />);
    expect(screen.getByRole("treegrid")).toBeTruthy();
    expect(row("EUR").getAttribute("aria-level")).toBe("1");
    expect(row("EUR").getAttribute("aria-expanded")).toBe("true");
    expect(row("USD").getAttribute("aria-expanded")).toBe("false");
    expect(row("e1").getAttribute("aria-level")).toBe("2");
    expect(row("e1").hasAttribute("aria-expanded")).toBe(false);
    // Where every row is on the page the browser counts them itself.
    expect(row("USD").getAttribute("aria-posinset")).toBe(inView ? "2" : null);
    expect(row("e2").getAttribute("aria-setsize")).toBe(inView ? "2" : null);
  });

  it("is not selected, and select-all leaves it out", () => {
    const onSelectionChange = vi.fn();
    render(<Grouped inView={inView} grid selectable selected={new Set()} onSelectionChange={onSelectionChange} />);
    expect(row("EUR").querySelector("input")).toBeNull();
    expect(row("EUR").hasAttribute("aria-selected")).toBe(false);
    // The column of the checkboxes is the name's.
    expect((row("EUR").firstElementChild as HTMLTableCellElement).colSpan).toBe(2);
    expect(row("EUR").childElementCount).toBe(3);
    fireEvent.click(screen.getByRole("checkbox", { name: "Select all rows" }));
    expect([...onSelectionChange.mock.calls[0][0]]).toEqual(["e1", "e2"]);
  });

  it("opens and closes with Enter on a subtotal, and goes from cell to cell with the arrows", () => {
    render(<Grouped inView={inView} grid />);
    enter();
    expect(at()).toBe("EUR,0*");
    press("ArrowRight");
    expect(at()).toBe("EUR,1");
    expect(row("e1")).not.toBeNull();
    press("Enter");
    expect(row("e1")).toBeNull();
    expect(at()).toBe("EUR,1");
    press("Enter");
    expect(row("e1")).not.toBeNull();
    press("ArrowLeft");
    press("ArrowLeft");
    expect(at()).toBe("EUR,0*");
    expect(row("e1")).not.toBeNull();
  });

  it("goes from the first cell of a member to its group", () => {
    render(<Grouped inView={inView} grid />);
    enter();
    press("ArrowDown");
    press("ArrowDown");
    press("ArrowRight");
    expect(at()).toBe("e2,1");
    press("ArrowLeft");
    expect(at()).toBe("e2,0");
    press("ArrowLeft");
    expect(at()).toBe("EUR,0*");
    press("ArrowLeft");
    expect(at()).toBe("EUR,0*");
  });
});

describe("TableGroupRow", () => {
  it("takes several columns for its name", () => {
    render(<Grouped group={{ colSpan: 2 }} selectable />);
    expect((row("EUR").firstElementChild as HTMLTableCellElement).colSpan).toBe(3);
  });

  it("writes the count in the app's format, and its words in the app's language", () => {
    const { rerender } = render(<PsiProvider formats={{ locale: "de-DE" }}><Grouped group={{ count: 12345 }} /></PsiProvider>);
    expect(screen.getAllByRole("button", { name: "EUR 12.345 rows" })).toHaveLength(1);
    rerender(<PsiProvider words={{ Table: { countLabel: (n, text) => `${text} Zeilen` } }}><Grouped /></PsiProvider>);
    expect(screen.getByRole("button", { name: "EUR 2 Zeilen" })).toBeTruthy();
    rerender(<Grouped group={{ countLabel: () => "two" }} />);
    expect(screen.getByRole("button", { name: "EUR two" })).toBeTruthy();
    rerender(<Grouped group={{ count: undefined }} />);
    expect(screen.getByRole("button", { name: "EUR" })).toBeTruthy();
  });

  it("stops being a treegrid when the last group goes", () => {
    const table = (groups: boolean) => (
      <Table grid><TableBody>
        {groups && <TableGroupRow label="G" open onOpenChange={() => {}} />}
        <TableRow><TableCell>a</TableCell></TableRow>
      </TableBody></Table>
    );
    const { rerender } = render(table(true));
    expect(screen.getByRole("treegrid")).toBeTruthy();
    rerender(table(false));
    expect(screen.getByRole("grid")).toBeTruthy();
  });

  it("warns of a group that the list does not name as one", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    render(<Table rows={["G"]}><TableBody>{() => <TableGroupRow label="G" open onOpenChange={() => {}} />}</TableBody></Table>);
    expect(warn.mock.calls.flat().join()).toMatch(/TableGroupRow.*"G".*group: true/);
  });

  it("passes its attributes and its ref on", () => {
    const ref = { current: null };
    render(<Grouped group={{ ref, className: "mine", id: "g", "data-x": "1" } as Partial<TableGroupRowProps>} />);
    expect(ref.current).toBeInstanceOf(HTMLTableRowElement);
    expect(document.querySelectorAll("#g.mine[data-x]").length).toBeGreaterThan(0);
  });
});
