import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Table } from "./Table.js";
import { TableHead } from "./TableHead.js";
import { TableBody } from "./TableBody.js";
import { TableRow } from "./TableRow.js";
import { TableCell } from "./TableCell.js";
import { TableHeaderCell } from "./TableHeaderCell.js";
import type { TableHeaderCellProps } from "./TableHeaderCell.js";
import { TableSortMark } from "./TableSortMark.js";
import { PsiProvider } from "../PsiProvider/PsiProvider.js";
import type { TableProps, TableSortState } from "./Table.js";

function sortable(sort: TableSortState | null, onSortChange = vi.fn()) {
  const utils = render(
    <Table sortable sort={sort} onSortChange={onSortChange}>
      <TableHead>
        <TableRow>
          <TableHeaderCell sortKey="date">Date</TableHeaderCell>
          <TableHeaderCell sortKey="amount" numeric>Amount</TableHeaderCell>
          <TableHeaderCell>Actions</TableHeaderCell>
        </TableRow>
      </TableHead>
      <TableBody>
        <TableRow rowId="t1"><TableCell>a</TableCell><TableCell numeric>1</TableCell><TableCell /></TableRow>
      </TableBody>
    </Table>,
  );
  return { ...utils, onSortChange };
}

describe("Table sorting", () => {
  it("puts aria-sort on the th, not the button", () => {
    sortable({ key: "date", direction: "asc" });
    const header = screen.getByRole("columnheader", { name: /Date/ });
    expect(header.getAttribute("aria-sort")).toBe("ascending");
    expect(header.querySelector("button")?.hasAttribute("aria-sort")).toBe(false);
  });

  it("reports descending for a desc sort", () => {
    sortable({ key: "date", direction: "desc" });
    expect(screen.getByRole("columnheader", { name: /Date/ }).getAttribute("aria-sort")).toBe("descending");
  });

  it("reports none on sortable columns that are not the active sort", () => {
    sortable({ key: "date", direction: "asc" });
    expect(screen.getByRole("columnheader", { name: /Amount/ }).getAttribute("aria-sort")).toBe("none");
  });

  it("omits aria-sort entirely on a column with no sortKey", () => {
    sortable({ key: "date", direction: "asc" });
    expect(screen.getByRole("columnheader", { name: "Actions" }).hasAttribute("aria-sort")).toBe(false);
  });

  it("emits asc when an unsorted column is activated", async () => {
    const { onSortChange } = sortable({ key: "date", direction: "asc" });
    await userEvent.click(screen.getByRole("button", { name: /Amount/ }));
    expect(onSortChange).toHaveBeenCalledWith({ key: "amount", direction: "asc" });
  });

  it("toggles direction when the active column is activated again", async () => {
    const { onSortChange } = sortable({ key: "date", direction: "asc" });
    await userEvent.click(screen.getByRole("button", { name: /Date/ }));
    expect(onSortChange).toHaveBeenCalledWith({ key: "date", direction: "desc" });
  });

  it("toggles a descending column back to ascending", async () => {
    const { onSortChange } = sortable({ key: "date", direction: "desc" });
    await userEvent.click(screen.getByRole("button", { name: /Date/ }));
    expect(onSortChange).toHaveBeenCalledWith({ key: "date", direction: "asc" });
  });

  it("renders no sort button when the table is not sortable", () => {
    render(
      <Table>
        <TableHead><TableRow><TableHeaderCell sortKey="date">Date</TableHeaderCell></TableRow></TableHead>
        <TableBody><TableRow><TableCell>a</TableCell></TableRow></TableBody>
      </Table>,
    );
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("shows a two-way mark on a sortable column that is not sorted (D126)", () => {
    sortable({ key: "date", direction: "asc" });
    const mark = screen.getByRole("columnheader", { name: /Amount/ }).querySelector("[data-mark]");
    expect(mark?.getAttribute("data-mark")).toBe("both");
    expect(mark?.hasAttribute("data-active")).toBe(false);
    expect(mark?.getAttribute("aria-hidden")).toBe("true");
    expect(mark?.querySelector("svg")).not.toBeNull();
  });

  it("shows an up arrow on an ascending column and a down arrow on a descending one", () => {
    const { unmount } = sortable({ key: "date", direction: "asc" });
    let mark = screen.getByRole("columnheader", { name: /Date/ }).querySelector("[data-mark]");
    expect(mark?.getAttribute("data-mark")).toBe("asc");
    expect(mark?.hasAttribute("data-active")).toBe(true);
    unmount();
    sortable({ key: "date", direction: "desc" });
    mark = screen.getByRole("columnheader", { name: /Date/ }).querySelector("[data-mark]");
    expect(mark?.getAttribute("data-mark")).toBe("desc");
  });

  it("keeps the mark out of the header's accessible name", () => {
    sortable(null);
    expect(screen.getByRole("button", { name: "Amount" })).toBeTruthy();
  });

  it("draws no mark on a column without a sortKey", () => {
    sortable(null);
    expect(screen.getByRole("columnheader", { name: "Actions" }).querySelector("[data-mark]")).toBeNull();
  });
});

/** Three sortable columns, with any sort props (D200). */
function three(props: Partial<TableProps>, date: Partial<TableHeaderCellProps> = {}) {
  return render(
    <Table sortable {...props}>
      <TableHead>
        <TableRow>
          <TableHeaderCell sortKey="date" {...date}>Date</TableHeaderCell>
          <TableHeaderCell sortKey="desk">Desk</TableHeaderCell>
          <TableHeaderCell sortKey="amount" numeric>Amount</TableHeaderCell>
        </TableRow>
      </TableHead>
      <TableBody><TableRow><TableCell>a</TableCell><TableCell>b</TableCell><TableCell numeric>1</TableCell></TableRow></TableBody>
    </Table>,
  );
}
const header = (name: string) => screen.getByRole("columnheader", { name });
const press = (name: string) => userEvent.click(screen.getByRole("button", { name }));

describe("back to unsorted (D200)", () => {
  it("clears after the last direction when onSortClear is passed", async () => {
    const onSortChange = vi.fn();
    const onSortClear = vi.fn();
    three({ sort: { key: "date", direction: "desc" }, onSortChange, onSortClear });
    await press("Date");
    expect(onSortClear).toHaveBeenCalledTimes(1);
    expect(onSortChange).not.toHaveBeenCalled();
  });

  it("goes to the second direction first", async () => {
    const onSortChange = vi.fn();
    const onSortClear = vi.fn();
    three({ sort: { key: "date", direction: "asc" }, onSortChange, onSortClear });
    await press("Date");
    expect(onSortChange).toHaveBeenCalledWith({ key: "date", direction: "desc" });
    expect(onSortClear).not.toHaveBeenCalled();
  });
});

describe("several sorted columns (D200)", () => {
  const sorts: TableSortState[] = [{ key: "desk", direction: "asc" }, { key: "amount", direction: "desc" }];

  it("adds a new column last", async () => {
    const onSortsChange = vi.fn();
    three({ sorts, onSortsChange });
    await press("Date");
    expect(onSortsChange).toHaveBeenCalledWith([...sorts, { key: "date", direction: "asc" }]);
  });

  it("turns a column in its place, and then takes it out", async () => {
    const onSortsChange = vi.fn();
    three({ sorts, onSortsChange });
    await press("Desk");
    expect(onSortsChange).toHaveBeenLastCalledWith([{ key: "desk", direction: "desc" }, sorts[1]]);
    await press("Amount");
    expect(onSortsChange).toHaveBeenLastCalledWith([sorts[0]]);
  });

  it("does not change the array it was given, and does not call onSortChange", async () => {
    const onSortChange = vi.fn();
    const given = Object.freeze([...sorts]) as TableSortState[];
    three({ sorts: given, onSortsChange: vi.fn(), onSortChange, onSortClear: onSortChange });
    await press("Amount");
    await press("Date");
    expect(onSortChange).not.toHaveBeenCalled();
    expect(given).toEqual(sorts);
  });

  it("has aria-sort on the first column alone, and none only on unsorted ones", () => {
    three({ sorts, onSortsChange: vi.fn() });
    expect(header("Desk").getAttribute("aria-sort")).toBe("ascending");
    expect(header("Amount").hasAttribute("aria-sort")).toBe(false);
    expect(header("Date").getAttribute("aria-sort")).toBe("none");
  });

  it("describes the order in words, and draws the number", () => {
    three({ sorts, onSortsChange: vi.fn() });
    expect(screen.getByRole("button", { name: "Desk" })).toHaveAccessibleDescription("Sorted 1 of 2, ascending");
    expect(screen.getByRole("button", { name: "Amount" })).toHaveAccessibleDescription("Sorted 2 of 2, descending");
    expect(screen.getByRole("button", { name: "Date" })).toHaveAccessibleDescription("");
    expect(screen.getByRole("button", { name: "Amount" }).textContent).toBe("Amount2");
  });

  it("says nothing of an order while one column is sorted", () => {
    three({ sorts: [sorts[0]], onSortsChange: vi.fn() });
    expect(screen.getByRole("button", { name: "Desk" })).toHaveAccessibleDescription("");
    expect(screen.getByRole("button", { name: "Desk" }).textContent).toBe("Desk");
  });

  it("can be translated, by prop and by PsiProvider", () => {
    const said = (n: number, of: number, d: string) => `${n} von ${of} ${d === "asc" ? "auf" : "ab"}`;
    const { unmount } = three({ sorts, onSortsChange: vi.fn(), sortOrderLabel: said });
    expect(screen.getByRole("button", { name: "Amount" })).toHaveAccessibleDescription("2 von 2 ab");
    unmount();
    render(
      <PsiProvider words={{ Table: { sortOrderLabel: said } }}>
        <Table sortable sorts={sorts} onSortsChange={vi.fn()}>
          <TableHead><TableRow><TableHeaderCell sortKey="desk">Desk</TableHeaderCell></TableRow></TableHead>
          <TableBody><TableRow><TableCell>b</TableCell></TableRow></TableBody>
        </Table>
      </PsiProvider>,
    );
    expect(screen.getByRole("button", { name: "Desk" })).toHaveAccessibleDescription("1 von 2 auf");
  });

  it("warns without onSortsChange", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    three({ sorts: [] });
    expect(warn.mock.calls.map((c) => c[0])).toEqual([expect.stringContaining("without `onSortsChange`")]);
    warn.mockRestore();
  });
});

describe("a header that sorts one way (D200)", () => {
  const mark = () => header("Date").querySelector("[data-mark]")!.getAttribute("data-mark");

  it("shows one arrow, and asks for its own direction", async () => {
    const onSortChange = vi.fn();
    three({ sort: null, onSortChange }, { sortDirections: ["desc"] });
    expect(mark()).toBe("only-desc");
    expect(header("Date").querySelectorAll("polyline")).toHaveLength(1);
    await press("Date");
    expect(onSortChange).toHaveBeenCalledWith({ key: "date", direction: "desc" });
  });

  it("does nothing once sorted, says so, and keeps its focus", async () => {
    const onSortChange = vi.fn();
    three({ sort: { key: "date", direction: "asc" }, onSortChange }, { sortDirections: ["asc"] });
    await press("Date");
    expect(onSortChange).not.toHaveBeenCalled();
    const button = screen.getByRole("button", { name: "Date" });
    expect(button.getAttribute("aria-disabled")).toBe("true");
    expect(button).toHaveFocus();
    expect(mark()).toBe("asc");
  });

  it("clears where there is a way back", async () => {
    const onSortClear = vi.fn();
    const { unmount } = three({ sort: { key: "date", direction: "asc" }, onSortChange: vi.fn(), onSortClear }, { sortDirections: ["asc"] });
    await press("Date");
    expect(onSortClear).toHaveBeenCalledTimes(1);
    unmount();
    const onSortsChange = vi.fn();
    three({ sorts: [{ key: "date", direction: "asc" }], onSortsChange }, { sortDirections: ["asc"] });
    await press("Date");
    expect(onSortsChange).toHaveBeenCalledWith([]);
  });

  it("starts with the first of two", async () => {
    const onSortChange = vi.fn();
    const { unmount } = three({ sort: null, onSortChange }, { sortDirections: ["desc", "asc"] });
    expect(mark()).toBe("both");
    await press("Date");
    expect(onSortChange).toHaveBeenLastCalledWith({ key: "date", direction: "desc" });
    unmount();
    three({ sort: { key: "date", direction: "desc" }, onSortChange }, { sortDirections: ["desc", "asc"] });
    await press("Date");
    expect(onSortChange).toHaveBeenLastCalledWith({ key: "date", direction: "asc" });
  });

  it("goes to its own direction from one it does not offer", async () => {
    const onSortChange = vi.fn();
    three({ sort: { key: "date", direction: "desc" }, onSortChange }, { sortDirections: ["asc"] });
    await press("Date");
    expect(onSortChange).toHaveBeenCalledWith({ key: "date", direction: "asc" });
  });

  it("does not put sortDirections on the th", () => {
    const { container } = three({ sort: null, onSortChange: vi.fn() }, { sortDirections: ["asc"] });
    expect(container.innerHTML.toLowerCase()).not.toContain("sortdirections");
  });

  it("is a mark of its own too", () => {
    const { container, rerender } = render(<TableSortMark only="asc" />);
    expect(container.querySelector("[data-mark]")!.getAttribute("data-mark")).toBe("only-asc");
    rerender(<TableSortMark only="asc" direction="desc" />);
    expect(container.querySelector("[data-mark]")!.getAttribute("data-mark")).toBe("desc");
  });
});
