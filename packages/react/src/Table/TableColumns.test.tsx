import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { Table } from "./Table.js";
import { TableHead } from "./TableHead.js";
import { TableBody } from "./TableBody.js";
import { TableRow } from "./TableRow.js";
import { TableCell } from "./TableCell.js";
import { TableHeaderCell } from "./TableHeaderCell.js";
import { TableSortMark } from "./TableSortMark.js";
import { Input } from "../Input/Input.js";
import { Select } from "../Select/Select.js";
import type { TableProps } from "./Table.js";
import type { TableHeaderCellProps } from "./TableHeaderCell.js";

function one(header: TableHeaderCellProps, table: Omit<TableProps, "children"> = {}) {
  render(
    <Table {...table}>
      <TableHead><TableRow><TableHeaderCell {...header}>Name</TableHeaderCell></TableRow></TableHead>
      <TableBody><TableRow rowId="a"><TableCell rowHeader>Acme</TableCell><TableCell>1</TableCell></TableRow></TableBody>
    </Table>,
  );
  return screen.getByRole("columnheader", { name: "Name" });
}

describe("Table column widths (D181)", () => {
  it("sets a number as px and a string as given", () => {
    expect(one({ width: 120 }).style.width).toBe("120px");
  });

  it("takes any CSS width as a string", () => {
    expect(one({ width: "30%" }).style.width).toBe("30%");
  });

  it("keeps a caller's own style, and lets its width win", () => {
    const th = one({ width: 120, style: { width: "50%", color: "red" } });
    expect(th.style.width).toBe("50%");
    expect(th.style.color).toBe("red");
  });

  it("writes no style without a width", () => {
    expect(one({}).hasAttribute("style")).toBe(false);
  });

  it("carries the fixed class only with layout fixed", () => {
    one({}, { layout: "fixed" });
    expect(screen.getByRole("table").className).toMatch(/fixed/);
  });

  it("is the auto layout by default", () => {
    one({});
    expect(screen.getByRole("table").className).not.toMatch(/fixed/);
  });
});

describe("Stable hooks (D181)", () => {
  it("marks header cells and body cells, row headers included", () => {
    expect(one({}).hasAttribute("data-psi-table-header-cell")).toBe(true);
    expect(screen.getByRole("rowheader").hasAttribute("data-psi-table-cell")).toBe(true);
    expect(screen.getByRole("cell", { name: "1" }).hasAttribute("data-psi-table-cell")).toBe(true);
  });

  it("marks the input and the select themselves", () => {
    render(<><Input aria-label="Name" /><Select aria-label="Plan"><option>Free</option></Select></>);
    expect(screen.getByRole("textbox").hasAttribute("data-psi-input")).toBe(true);
    expect(screen.getByRole("combobox").hasAttribute("data-psi-select")).toBe(true);
  });
});

describe("A caller's aria-sort (D181)", () => {
  it("stays on a table that is not sortable", () => {
    expect(one({ "aria-sort": "descending", sortKey: "name" }).getAttribute("aria-sort")).toBe("descending");
  });

  it("stays on a column without a sortKey in a sortable table", () => {
    expect(one({ "aria-sort": "ascending" }, { sortable: true, onSortChange: vi.fn() }).getAttribute("aria-sort")).toBe("ascending");
  });

  it("gives way on a column the Table sorts", () => {
    const th = one(
      { "aria-sort": "descending", sortKey: "name" },
      { sortable: true, sort: { key: "name", direction: "asc" }, onSortChange: vi.fn() },
    );
    expect(th.getAttribute("aria-sort")).toBe("ascending");
  });
});

describe("TableSortMark (D181)", () => {
  it("draws the two-way mark without a direction, and is hidden", () => {
    const { container } = render(<TableSortMark />);
    const mark = container.firstElementChild!;
    expect(mark.getAttribute("data-mark")).toBe("both");
    expect(mark.hasAttribute("data-active")).toBe(false);
    expect(mark.getAttribute("aria-hidden")).toBe("true");
  });

  it("draws the arrow for a direction, as active, with the caller's attributes", () => {
    const { container } = render(<TableSortMark direction="desc" className="mine" data-testid="m" />);
    const mark = container.firstElementChild!;
    expect(mark.getAttribute("data-mark")).toBe("desc");
    expect(mark.hasAttribute("data-active")).toBe(true);
    expect(mark.className).toMatch(/mine/);
    expect(mark.getAttribute("data-testid")).toBe("m");
  });
});

describe("A header with several rows (D181)", () => {
  const twoRows = (selectable: boolean) =>
    render(
      <Table selectable={selectable} selected={new Set()} onSelectionChange={vi.fn()}>
        <TableHead>
          <TableRow><TableHeaderCell colSpan={2}>Trade</TableHeaderCell></TableRow>
          <TableRow><TableHeaderCell>Pair</TableHeaderCell><TableHeaderCell>Size</TableHeaderCell></TableRow>
        </TableHead>
        <TableBody><TableRow rowId="a"><TableCell>EUR</TableCell><TableCell>1</TableCell></TableRow></TableBody>
      </Table>,
    );

  it("spans the select-all cell over every header row", () => {
    twoRows(true);
    const cell = screen.getByRole("checkbox", { name: "Select all rows" }).closest("th")!;
    expect(cell.rowSpan).toBe(2);
  });

  it("counts and fills header rows inside a fragment", () => {
    const { container } = render(
      <Table selectable selected={new Set()} onSelectionChange={() => {}}>
        <TableHead>
          <>
            <TableRow><TableHeaderCell colSpan={2}>Group</TableHeaderCell></TableRow>
            {null}
            <TableRow><TableHeaderCell>A</TableHeaderCell><TableHeaderCell>B</TableHeaderCell></TableRow>
          </>
        </TableHead>
        <TableBody><TableRow rowId="a"><TableCell>1</TableCell><TableCell>2</TableCell></TableRow></TableBody>
      </Table>,
    );
    const head = container.querySelector("thead")!;
    expect([...head.children].map((el) => el.tagName)).toEqual(["TR", "TR"]);
    expect(head.querySelectorAll("input")).toHaveLength(1);
    expect(head.rows[0].cells[0].rowSpan).toBe(2);
    expect(head.rows[1].cells).toHaveLength(2);
  });

  it("writes no rowspan over a single header row", () => {
    one({}, { selectable: true, selected: new Set(), onSelectionChange: vi.fn() });
    const cell = screen.getByRole("checkbox", { name: "Select all rows" }).closest("th")!;
    expect(cell.hasAttribute("rowspan")).toBe(false);
  });
});
