import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { StrictMode, useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PsiProvider } from "../PsiProvider/PsiProvider.js";
import { Table } from "./Table.js";
import type { TableProps, TableSortState } from "./Table.js";
import { TableBody } from "./TableBody.js";
import { TableCell } from "./TableCell.js";
import { TableGroupRow } from "./TableGroupRow.js";
import { TableHead } from "./TableHead.js";
import { TableHeaderCell } from "./TableHeaderCell.js";
import type { TableHeaderCellProps } from "./TableHeaderCell.js";
import { TableRow } from "./TableRow.js";
import type { TableColumn } from "./tableColumns.js";

/** D222. What the keys and the pointer report, and what a screen reader reads. How it
 * is laid out is in table-columns.interaction.spec.ts. */

const LABELS: Record<string, string> = { pair: "Pair", amount: "Amount", rate: "Rate", note: "Note" };
const START: TableColumn[] = [
  { id: "pair", visible: true, width: 100 },
  { id: "amount", visible: true, width: 120 },
  { id: "rate", visible: true, width: 140 },
  { id: "note", visible: true },
];

type OrdersProps = Partial<TableProps> & { start?: TableColumn[]; cells?: Record<string, Partial<TableHeaderCellProps>>; byIndex?: boolean; keep?: boolean };

let reports: TableColumn[][] = [];
const last = () => reports.at(-1)!;
const widthOf = (id: string) => last().find((c) => c.id === id)!.width;
const order = () => last().map((c) => c.id).join(" ");

function Orders({ start = START, cells = {}, byIndex, keep = true, ...props }: OrdersProps) {
  const [columns, setColumns] = useState(start);
  const [sort, setSort] = useState<TableSortState | null>(null);
  const shown = columns.filter((c) => c.visible);
  return (
    <Table
      aria-label="Orders"
      columns={columns}
      resizableColumns
      movableColumns
      onColumnsChange={(next) => {
        reports.push(next);
        if (keep) setColumns(next);
      }}
      sortable
      sort={sort}
      onSortChange={setSort}
      {...props}
    >
      <TableHead>
        <TableRow>
          {shown.map((c, i) => (
            <TableHeaderCell key={byIndex ? i : c.id} sortKey={c.id === "note" ? undefined : c.id} {...cells[c.id]}>
              {cells[c.id]?.children ?? LABELS[c.id]}
            </TableHeaderCell>
          ))}
        </TableRow>
      </TableHead>
      <TableBody>
        <TableRow rowId="a">
          {shown.map((c, i) => (
            <TableCell key={byIndex ? i : c.id}>{c.id}</TableCell>
          ))}
        </TableRow>
      </TableBody>
    </Table>
  );
}

const handle = (name: string) => screen.getByRole("separator", { name: `Resize ${name}` });
const sortButton = (name: string) => screen.getByRole("button", { name });
const header = (name: string) => screen.getByRole("columnheader", { name });
const press = (key: string, init: Record<string, unknown> = {}) => fireEvent.keyDown(document.activeElement!, { key, ...init });
const said = () => document.querySelector("[data-psi-table-moves]")!.textContent;
/** jsdom has no PointerEvent with these. */
const pointer = (target: Element | Window, type: string, init: Record<string, unknown> = {}) => {
  const event = new MouseEvent(type, { bubbles: true, cancelable: true, button: 0, buttons: type === "pointerup" ? 0 : 1, ...init });
  Object.assign(event, { pointerId: 1, pointerType: init.pointerType ?? "mouse" });
  act(() => void target.dispatchEvent(event));
  return event;
};

beforeEach(() => {
  reports = [];
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("Table with neither switch", () => {
  it("has no handle, no name of its own and no live region", () => {
    const { container } = render(<Orders resizableColumns={false} movableColumns={false} />);
    expect(screen.queryAllByRole("separator")).toHaveLength(0);
    expect(container.querySelector("[aria-labelledby], [aria-keyshortcuts], [data-psi-table-moves], th[tabindex]")).toBeNull();
    expect(container.querySelector("th")!.innerHTML.startsWith("<button")).toBe(true);
  });

  it("each switch brings only its own", () => {
    const { container, unmount } = render(<Orders movableColumns={false} />);
    expect(screen.getAllByRole("separator")).toHaveLength(4);
    expect(container.querySelector("[aria-keyshortcuts], [data-psi-table-moves]")).toBeNull();
    unmount();
    render(<Orders resizableColumns={false} />);
    expect(screen.queryAllByRole("separator")).toHaveLength(0);
    act(() => sortButton("Pair").focus());
    press("ArrowRight", { altKey: true });
    expect(order()).toBe("amount pair rate note");
  });
});

describe("The width handle", () => {
  it("is named by its header, and is not in the header's own name", () => {
    render(<Orders />);
    expect(screen.getAllByRole("columnheader").map((th) => th.getAttribute("aria-labelledby"))).not.toContain(null);
    expect(header("Pair")).toBeInTheDocument();
    expect(within(header("Pair")).getByRole("separator", { name: "Resize Pair" })).toHaveAttribute("aria-valuetext", "100 pixels");
  });

  it("goes by the app's own name of the header", () => {
    render(<Orders cells={{ pair: { "aria-label": "Currency pair" } }} />);
    expect(header("Currency pair")).toBeInTheDocument();
    expect(handle("Currency pair")).toBeInTheDocument();
  });

  it("says its value and its limits", () => {
    render(<Orders cells={{ pair: { minWidth: 80, maxWidth: 300 } }} />);
    expect(handle("Pair")).toHaveAttribute("aria-valuenow", "100");
    expect(handle("Pair")).toHaveAttribute("aria-valuemin", "80");
    expect(handle("Pair")).toHaveAttribute("aria-valuemax", "300");
    expect(handle("Amount")).toHaveAttribute("aria-valuemin", "64");
    expect(handle("Amount")).toHaveAttribute("aria-valuemax", "800");
    expect(handle("Amount")).toHaveAttribute("aria-orientation", "vertical");
  });

  it("goes in steps of 8, and of 32 with Shift", () => {
    render(<Orders />);
    act(() => handle("Pair").focus());
    press("ArrowRight");
    expect(widthOf("pair")).toBe(108);
    press("ArrowRight", { shiftKey: true });
    expect(widthOf("pair")).toBe(140);
    press("ArrowLeft");
    expect(widthOf("pair")).toBe(132);
    expect(last().slice(1)).toEqual(START.slice(1));
    expect(handle("Pair")).toHaveAttribute("aria-valuetext", "132 pixels");
  });

  it("follows the screen from right to left", () => {
    render(<Orders dir="rtl" style={{ direction: "rtl" }} />);
    act(() => handle("Pair").focus());
    press("ArrowLeft");
    expect(widthOf("pair")).toBe(108);
  });

  it("stops at its limits, and Home and End go there", () => {
    render(<Orders cells={{ pair: { minWidth: 96, maxWidth: 110 } }} />);
    act(() => handle("Pair").focus());
    press("ArrowLeft");
    expect(widthOf("pair")).toBe(96);
    press("ArrowLeft");
    expect(reports).toHaveLength(1);
    press("End");
    expect(widthOf("pair")).toBe(110);
    press("Home");
    expect(widthOf("pair")).toBe(96);
  });

  it("goes back to the first width with Enter and a double click", () => {
    render(<Orders />);
    act(() => handle("Pair").focus());
    press("Enter");
    expect(reports).toHaveLength(0);
    press("End");
    press("Enter");
    expect(widthOf("pair")).toBe(100);
    press("Home");
    fireEvent.doubleClick(handle("Pair"));
    expect(widthOf("pair")).toBe(100);
  });

  it("goes back to the header cell's own width, and leaves none in the list", () => {
    render(<Orders cells={{ pair: { width: 90 } }} />);
    act(() => handle("Pair").focus());
    press("Enter");
    expect(last()[0]).toEqual({ id: "pair", visible: true });
    expect("width" in last()[0]).toBe(false);
  });

  it("leaves chords to the app and the browser", () => {
    render(<Orders movableColumns={false} />);
    act(() => handle("Pair").focus());
    for (const init of [{ altKey: true }, { ctrlKey: true }, { metaKey: true }]) expect(press("ArrowRight", init)).toBe(true);
    expect(reports).toHaveLength(0);
  });

  it("is not there for a column of one width, nor on a cell over several", () => {
    render(<Orders cells={{ pair: { minWidth: 100, maxWidth: 100 } }} />);
    expect(screen.queryByRole("separator", { name: "Resize Pair" })).toBeNull();
    expect(screen.getAllByRole("separator")).toHaveLength(3);
  });

  it("a server's page has no control that does nothing", () => {
    const html = renderToString(<Orders />);
    expect(html).not.toContain("separator");
    expect(html).not.toContain("aria-keyshortcuts");
  });

  it("does not sort", () => {
    render(<Orders />);
    fireEvent.click(handle("Pair"));
    expect(header("Pair")).toHaveAttribute("aria-sort", "none");
  });
});

describe("Dragging a width", () => {
  const col = () => document.querySelectorAll("col")[0] as HTMLElement;

  it("writes to the page, and reports once on release", () => {
    render(<Orders />);
    pointer(handle("Pair"), "pointerdown", { clientX: 100 });
    expect(handle("Pair")).toHaveFocus();
    pointer(window, "pointermove", { clientX: 130 });
    expect(col().style.width).toBe("130px");
    expect(handle("Pair")).toHaveAttribute("aria-valuetext", "130 pixels");
    pointer(window, "pointermove", { clientX: 150 });
    expect(reports).toHaveLength(0);
    pointer(window, "pointerup", { clientX: 150 });
    expect(reports).toHaveLength(1);
    expect(widthOf("pair")).toBe(150);
    expect(col().style.width).toBe("150px");
  });

  it("goes back when the app does not keep it", () => {
    render(<Orders keep={false} />);
    pointer(handle("Pair"), "pointerdown", { clientX: 100 });
    pointer(window, "pointermove", { clientX: 130 });
    pointer(window, "pointerup");
    expect(reports).toHaveLength(1);
    expect(col().style.width).toBe("100px");
    expect(handle("Pair")).toHaveAttribute("aria-valuenow", "100");
  });

  it("Escape takes it back, and a dialog around the table does not hear it", () => {
    const outer = vi.fn();
    render(
      <div onKeyDown={outer}>
        <Orders />
      </div>,
    );
    pointer(handle("Pair"), "pointerdown", { clientX: 100 });
    pointer(window, "pointermove", { clientX: 130 });
    expect(document.documentElement).toHaveAttribute("data-psi-table-dragging", "width");
    // A native dialog closes unless the default is prevented.
    expect(press("Escape")).toBe(false);
    expect(col().style.width).toBe("100px");
    pointer(window, "pointerup");
    expect(reports).toHaveLength(0);
    expect(outer).not.toHaveBeenCalled();
    expect(document.querySelector("[data-psi-table-dragging], [data-psi-table-held]")).toBeNull();
  });

  it("ends at a move with no button down, and stays within the limits", () => {
    render(<Orders />);
    pointer(handle("Pair"), "pointerdown", { clientX: 100 });
    pointer(window, "pointermove", { clientX: -500 });
    expect(col().style.width).toBe("64px");
    pointer(window, "pointermove", { clientX: 300, buttons: 0 });
    expect(widthOf("pair")).toBe(64);
  });

  it("renders no row", () => {
    let renders = 0;
    const Cell = () => {
      renders++;
      return <TableCell>1</TableCell>;
    };
    render(
      <Table columns={START.slice(0, 1)} resizableColumns onColumnsChange={() => {}}>
        <TableHead>
          <TableRow>
            <TableHeaderCell>Pair</TableHeaderCell>
          </TableRow>
        </TableHead>
        <TableBody>
          <TableRow>
            <Cell />
          </TableRow>
        </TableBody>
      </Table>,
    );
    const before = renders;
    pointer(handle("Pair"), "pointerdown", { clientX: 100 });
    for (let x = 101; x < 140; x++) pointer(window, "pointermove", { clientX: x });
    pointer(window, "pointerup");
    expect(renders).toBe(before);
  });
});

describe("Moving a column with the keys", () => {
  it("goes one place, says so, and keeps the focus", () => {
    render(<Orders />);
    act(() => sortButton("Amount").focus());
    expect(press("ArrowRight", { altKey: true })).toBe(false);
    expect(order()).toBe("pair rate amount note");
    expect(said()).toBe("Amount, column 3 of 4");
    expect(sortButton("Amount")).toHaveFocus();
    press("ArrowLeft", { altKey: true });
    press("ArrowLeft", { altKey: true });
    expect(order()).toBe("amount pair rate note");
    expect(said()).toBe("Amount, column 1 of 4");
  });

  it("at an edge says the place again and reports nothing", () => {
    render(<Orders />);
    act(() => sortButton("Pair").focus());
    expect(press("ArrowLeft", { altKey: true })).toBe(false);
    expect(reports).toHaveLength(0);
    expect(said()).toBe("Pair, column 1 of 4");
  });

  it("keeps the focus with the column when the app's cells have no key of their own", () => {
    render(<Orders byIndex />);
    act(() => handle("Amount").focus());
    press("ArrowRight", { altKey: true });
    expect(order()).toBe("pair rate amount note");
    expect(handle("Amount")).toHaveFocus();
    expect(said()).toBe("Amount, column 3 of 4");
  });

  it("follows the screen from right to left, and leaves a hidden column where it is", () => {
    const start = START.map((c) => (c.id === "amount" ? { ...c, visible: false } : c));
    render(<Orders start={start} style={{ direction: "rtl" }} />);
    act(() => sortButton("Pair").focus());
    press("ArrowLeft", { altKey: true });
    expect(order()).toBe("amount rate pair note");
    expect(said()).toBe("Pair, column 2 of 3");
  });

  it("a pinned column stays among the pinned ones", () => {
    const start = START.map((c, i) => (i < 2 ? { ...c, pinned: "start" as const } : c));
    render(<Orders start={start} />);
    act(() => sortButton("Amount").focus());
    press("ArrowRight", { altKey: true });
    expect(reports).toHaveLength(0);
    press("ArrowLeft", { altKey: true });
    expect(order()).toBe("amount pair rate note");
  });

  it("a header cell with no control is a Tab stop, but not in a grid", () => {
    const { unmount } = render(<Orders resizableColumns={false} />);
    expect(header("Note")).toHaveAttribute("tabindex", "0");
    expect(header("Note")).toHaveAttribute("aria-keyshortcuts", "Alt+ArrowLeft Alt+ArrowRight");
    expect(header("Pair")).not.toHaveAttribute("tabindex");
    act(() => header("Note").focus());
    press("ArrowLeft", { altKey: true });
    expect(header("Note")).toHaveFocus();
    expect(order()).toBe("pair amount note rate");
    unmount();
    render(<Orders resizableColumns={false} grid />);
    expect(header("Note")).not.toHaveAttribute("tabindex");
  });

  it("the app's own handler can keep the key", () => {
    render(<Orders cells={{ pair: { onKeyDown: (event) => event.preventDefault() } }} />);
    act(() => sortButton("Pair").focus());
    press("ArrowRight", { altKey: true });
    expect(reports).toHaveLength(0);
  });

  it("says nothing of a move that the app did not make", () => {
    render(<Orders keep={false} />);
    act(() => sortButton("Pair").focus());
    press("ArrowRight", { altKey: true });
    expect(reports).toHaveLength(1);
    expect(said()).toBe("");
  });

  it("speaks through the provider, in its words", () => {
    vi.useFakeTimers();
    const heard: string[] = [];
    render(
      <PsiProvider
        onAnnounce={(message) => void heard.push(String(message))}
        words={{ Table: { resizeLabel: "Breite", columnWidthLabel: (w) => `${w} Pixel`, columnMovedLabel: (c, p, n) => `${c}, Spalte ${p} von ${n}` } }}
      >
        <Orders />
      </PsiProvider>,
    );
    expect(screen.getByRole("separator", { name: "Breite Pair" })).toHaveAttribute("aria-valuetext", "100 Pixel");
    act(() => sortButton("Pair").focus());
    press("ArrowRight", { altKey: true });
    expect(heard).toEqual(["Pair, Spalte 2 von 4"]);
    expect(document.querySelector("[data-psi-table-moves]")).toBeNull();
  });

  it("steps over a group whole, and stays in its own", () => {
    const start = ["pair", "amount", "rate", "note"].map((id) => ({ id, visible: true, width: 100 }));
    const Grouped = () => {
      const [columns, setColumns] = useState<TableColumn[]>(start);
      const at = (id: string) => columns.findIndex((c) => c.id === id);
      const inGroup = columns.filter((c) => c.id === "amount" || c.id === "rate");
      const top = (id: string) => (
        <TableHeaderCell key={id} rowSpan={2}>
          {LABELS[id]}
        </TableHeaderCell>
      );
      const group = (
        <TableHeaderCell key="group" colSpan={2}>
          Deal
        </TableHeaderCell>
      );
      const firsts = [["pair", top("pair")], ["note", top("note")], [inGroup[0].id, group]] as const;
      return (
        <Table
          columns={columns}
          resizableColumns
          movableColumns
          onColumnsChange={(next) => {
            reports.push(next);
            setColumns(next);
          }}
        >
          <TableHead>
            <TableRow>{[...firsts].sort((a, b) => at(a[0]) - at(b[0])).map(([, cell]) => cell)}</TableRow>
            <TableRow>
              {inGroup.map((c) => (
                <TableHeaderCell key={c.id}>{LABELS[c.id]}</TableHeaderCell>
              ))}
            </TableRow>
          </TableHead>
        </Table>
      );
    };
    render(<Grouped />);
    expect(within(header("Deal")).queryByRole("separator")).toBeNull();
    act(() => handle("Pair").focus());
    press("ArrowRight", { altKey: true });
    expect(order()).toBe("amount rate pair note");
    expect(said()).toBe("Pair, column 3 of 4");
    act(() => handle("Rate").focus());
    press("ArrowRight", { altKey: true });
    expect(reports).toHaveLength(1);
    press("ArrowLeft", { altKey: true });
    expect(order()).toBe("rate amount pair note");
  });
});

describe("Moving a column with the pointer", () => {
  /** Every column 100px wide, from 0. */
  const layOut = () => {
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
      const left = this instanceof HTMLTableCellElement ? this.cellIndex * 100 : 0;
      const width = this instanceof HTMLTableCellElement ? 100 : 400;
      return { left, right: left + width, width, top: 0, bottom: 40, height: 40, x: left, y: 0, toJSON: () => ({}) };
    });
    Object.defineProperty(document.documentElement, "clientWidth", { configurable: true, value: 400 });
  };

  it("goes where the line is, once, and does not sort", () => {
    layOut();
    render(<Orders />);
    pointer(sortButton("Pair"), "pointerdown", { clientX: 50 });
    pointer(window, "pointermove", { clientX: 52 });
    expect(document.querySelector("[data-psi-table-held]")).toBeNull();
    pointer(window, "pointermove", { clientX: 290 });
    expect(header("Pair")).toHaveAttribute("data-psi-table-held");
    expect(header("Note")).toHaveAttribute("data-psi-table-drop", "start");
    pointer(window, "pointerup", { clientX: 290 });
    fireEvent.click(sortButton("Pair"));
    expect(reports).toHaveLength(1);
    expect(order()).toBe("amount rate pair note");
    expect(said()).toBe("Pair, column 3 of 4");
    expect(header("Pair")).toHaveAttribute("aria-sort", "none");
    expect(document.querySelector("[data-psi-table-held], [data-psi-table-drop], [data-psi-table-dragging]")).toBeNull();
  });

  it("a press that did not move sorts", () => {
    render(<Orders />);
    pointer(sortButton("Pair"), "pointerdown", { clientX: 50 });
    pointer(window, "pointerup", { clientX: 50 });
    fireEvent.click(sortButton("Pair"));
    expect(header("Pair")).toHaveAttribute("aria-sort", "ascending");
  });

  it("Escape takes it back, and the release does not sort", () => {
    layOut();
    render(<Orders />);
    act(() => sortButton("Pair").focus());
    pointer(sortButton("Pair"), "pointerdown", { clientX: 50 });
    pointer(window, "pointermove", { clientX: 290 });
    press("Escape");
    expect(document.querySelector("[data-psi-table-held]")).toBeNull();
    pointer(window, "pointerup");
    fireEvent.click(sortButton("Pair"));
    expect(reports).toHaveLength(0);
    expect(header("Pair")).toHaveAttribute("aria-sort", "none");
  });

  it("not by touch, nor from a field in the header", () => {
    layOut();
    render(<Orders cells={{ note: { children: <input aria-label="Filter" /> } }} />);
    pointer(sortButton("Pair"), "pointerdown", { clientX: 50, pointerType: "touch" });
    pointer(window, "pointermove", { clientX: 290 });
    pointer(screen.getByLabelText("Filter"), "pointerdown", { clientX: 350 });
    pointer(window, "pointermove", { clientX: 10 });
    expect(document.querySelector("[data-psi-table-held]")).toBeNull();
  });
});

describe("In a grid", () => {
  const tabIn = () => act(() => document.querySelector<HTMLElement>("[data-psi-table-grid-edge]")!.focus());

  it("the sort button stays the cell's stop; F2 goes to the handle and back", () => {
    render(<Orders grid />);
    tabIn();
    press("ArrowUp");
    expect(sortButton("Pair")).toHaveFocus();
    press("ArrowRight");
    expect(sortButton("Amount")).toHaveFocus();
    press("F2");
    expect(handle("Amount")).toHaveFocus();
    press("ArrowRight");
    expect(widthOf("amount")).toBe(128);
    press("F2");
    expect(sortButton("Amount")).toHaveFocus();
  });

  it("without a sort button Enter goes to it", () => {
    render(<Orders grid sortable={false} />);
    tabIn();
    press("ArrowUp");
    expect(header("Pair")).toHaveFocus();
    press("Enter");
    expect(handle("Pair")).toHaveFocus();
    press("Escape");
    expect(header("Pair")).toHaveFocus();
  });

  it("after a move the arrows go on from the column's new place", () => {
    render(<Orders grid />);
    tabIn();
    press("ArrowUp");
    press("ArrowRight", { altKey: true });
    expect(sortButton("Pair")).toHaveFocus();
    press("ArrowDown");
    expect(document.activeElement).toHaveTextContent("pair");
    expect((document.activeElement as HTMLTableCellElement).cellIndex).toBe(1);
  });
});

describe("Headers that come, go and change", () => {
  const TWO: TableColumn[] = START.slice(0, 2);
  const head = (key: string) => (
    <TableHead key={key}>
      <TableRow>
        {TWO.map((c) => (
          <TableHeaderCell key={c.id}>{c.id}</TableHeaderCell>
        ))}
      </TableRow>
    </TableHead>
  );
  const Late = ({ children }: { children?: React.ReactNode }) => (
    <Table columns={TWO} onColumnsChange={(next) => void reports.push(next)} resizableColumns movableColumns>
      {children}
    </Table>
  );
  const handles = () => screen.queryAllByRole("separator");

  it("a head that comes later, or is another one, has handles that work", async () => {
    const { rerender } = render(<Late />);
    await act(async () => rerender(<Late>{head("1")}</Late>));
    expect(handles()).toHaveLength(2);
    await act(async () => rerender(<Late>{head("2")}</Late>));
    expect(handles()).toHaveLength(2);
    act(() => handles()[0].focus());
    press("ArrowRight");
    expect(widthOf("pair")).toBe(108);
  });

  it("also in StrictMode", () => {
    render(
      <StrictMode>
        <Late>{head("1")}</Late>
      </StrictMode>,
    );
    expect(handles()).toHaveLength(2);
  });

  it("the header of a group with one column left has no handle", () => {
    render(
      <Late>
        <TableHead>
          <TableRow>
            <TableHeaderCell rowSpan={2}>Pair</TableHeaderCell>
            <TableHeaderCell colSpan={1}>Deal</TableHeaderCell>
          </TableRow>
          <TableRow>
            <TableHeaderCell>Amount</TableHeaderCell>
          </TableRow>
        </TableHead>
      </Late>,
    );
    expect(handles()).toHaveLength(2);
    expect(document.querySelectorAll("[data-psi-table-column-handle]")).toHaveLength(2);
  });

  it("Alt with an arrow on the header of a group goes no page back, and moves nothing", () => {
    render(
      <Late>
        <TableHead>
          <TableRow>
            <TableHeaderCell colSpan={2} tabIndex={0}>
              Deal
            </TableHeaderCell>
          </TableRow>
        </TableHead>
      </Late>,
    );
    act(() => header("Deal").focus());
    expect(press("ArrowLeft", { altKey: true })).toBe(false);
    expect(press("ArrowLeft")).toBe(true);
    expect(reports).toHaveLength(0);
  });

  it("a column without a width starts within its limits", () => {
    render(<Orders cells={{ note: { minWidth: 200 } }} />);
    expect(header("Note").style.width).toBe("200px");
    expect(header("Pair").style.width).toBe("");
  });

  it("a width that the app sets under a drag stays when the drag is taken back", () => {
    let set!: (columns: TableColumn[]) => void;
    const Synced = () => {
      const [columns, setColumns] = useState(TWO);
      set = setColumns;
      return (
        <Table columns={columns} onColumnsChange={setColumns} resizableColumns>
          {head("1")}
        </Table>
      );
    };
    render(<Synced />);
    pointer(handles()[0], "pointerdown", { clientX: 0 });
    pointer(window, "pointermove", { clientX: 30 });
    act(() => set([{ ...TWO[0], width: 200 }, TWO[1]]));
    press("Escape");
    expect(document.querySelector("col")!.style.width).toBe("200px");
    expect(handles()[0]).toHaveAttribute("aria-valuenow", "200");
  });

  it("a drag ends with the pointer's cancel and with the table", () => {
    const { unmount } = render(<Orders />);
    pointer(handle("Pair"), "pointerdown", { clientX: 100 });
    pointer(window, "pointermove", { clientX: 130 });
    pointer(window, "pointercancel", { clientX: 130 });
    expect(document.querySelector("col")!.style.width).toBe("100px");
    pointer(handle("Pair"), "pointerdown", { clientX: 100 });
    pointer(window, "pointermove", { clientX: 130 });
    unmount();
    // Else the page would keep the cursor of a drag.
    expect(document.documentElement).not.toHaveAttribute("data-psi-table-dragging");
    pointer(window, "pointerup", { clientX: 140 });
    expect(reports).toHaveLength(0);
  });

  it("a move the app refused takes no focus when the order changes later", () => {
    let set!: (columns: TableColumn[]) => void;
    const Refuses = () => {
      const [columns, setColumns] = useState(TWO);
      set = setColumns;
      return (
        <Table columns={columns} onColumnsChange={() => {}} movableColumns>
          <TableHead>
            <TableRow>
              {columns.map((c) => (
                <TableHeaderCell key={c.id}>{c.id}</TableHeaderCell>
              ))}
            </TableRow>
          </TableHead>
        </Table>
      );
    };
    render(<Refuses />);
    act(() => header("pair").focus());
    press("ArrowRight", { altKey: true });
    act(() => (document.activeElement as HTMLElement).blur());
    const now = Date.now();
    vi.spyOn(Date, "now").mockReturnValue(now + 5000);
    act(() => set([TWO[1], TWO[0]]));
    expect(document.body).toHaveFocus();
  });
});

describe("A grid without either", () => {
  it("keeps the column across a row that is short", () => {
    const three = ["0", "1", "2"];
    render(
      <Table grid>
        <TableBody>
          <TableRow>{three.map((i) => <TableCell key={i}>{`x${i}`}</TableCell>)}</TableRow>
          <TableGroupRow label="G" open onOpenChange={() => {}} />
          <TableRow level={2}>{three.map((i) => <TableCell key={i}>{`y${i}`}</TableCell>)}</TableRow>
        </TableBody>
      </Table>,
    );
    act(() => document.querySelector<HTMLElement>("[data-psi-table-grid-edge]")!.focus());
    for (const key of ["ArrowRight", "ArrowRight", "ArrowDown", "ArrowDown"]) press(key);
    expect(document.activeElement).toHaveTextContent("y2");
  });
});

describe("The last column takes the room that is left (D239)", () => {
  const cols = () => [...document.querySelectorAll("col")].map((c) => c.style.width);
  const least = () => screen.getByRole("table").style.getPropertyValue("--_psi-table-least");
  const three = START.slice(0, 3);

  it("has no handle and no width in the colgroup, and its own is the least it gets", () => {
    render(<Orders start={three} lastColumnFills />);
    expect(cols()).toEqual(["100px", "120px", ""]);
    expect(screen.getAllByRole("separator").map((el) => el.getAttribute("aria-valuenow"))).toEqual(["100", "120"]);
    // jsdom lays nothing out: the others are 0 here.
    expect(least()).toBe("calc(0px + 140px)");
    expect(reports).toEqual([]);
  });

  it("goes to the column that is moved to the end, and leaves every width in the list as it was", () => {
    render(<Orders start={three} lastColumnFills />);
    act(() => sortButton("Amount").focus());
    press("ArrowRight", { altKey: true });
    expect(last()).toEqual([three[0], three[2], three[1]]);
    expect(cols()).toEqual(["100px", "140px", ""]);
    expect(least()).toBe("calc(0px + 120px)");
    expect(screen.queryByRole("separator", { name: "Resize Amount" })).toBeNull();
    expect(handle("Rate")).toBeInTheDocument();
  });

  it("takes the header's own width when the list has none, a length too, and else 160px", () => {
    const { unmount } = render(<Orders lastColumnFills cells={{ note: { width: "calc(8ch + 24px)" } }} />);
    expect(least()).toBe("calc(0px + calc(8ch + 24px))");
    unmount();
    render(<Orders lastColumnFills />);
    expect(least()).toBe("calc(0px + 160px)");
  });

  it("does not measure a width in percent, which would grow with the table", () => {
    const bare = three.map(({ id, visible }) => ({ id, visible }));
    const last = () => screen.getByRole("table").style.getPropertyValue("--_psi-table-last");
    const { unmount } = render(<Orders start={bare} lastColumnFills cells={{ pair: { width: "30%" }, amount: { width: "20%" }, rate: { width: 90 } }} />);
    expect(least()).toBe("calc((0px + 90px) / 0.5)");
    expect(last()).toBe("");
    unmount();
    render(<Orders start={bare} lastColumnFills cells={{ pair: { width: "50%" }, amount: { width: "50%" } }} />);
    expect(least()).toBe("");
    expect(last()).toBe("160px");
  });

  it("keeps the focus on a column that its handle moves to the end, and on one that leaves it", () => {
    const { unmount } = render(<Orders start={three} lastColumnFills sortable={false} />);
    act(() => handle("Amount").focus());
    press("ArrowRight", { altKey: true });
    expect(header("Amount")).toHaveFocus();
    press("ArrowLeft", { altKey: true });
    expect(handle("Amount")).toHaveFocus();
    unmount();
    render(<Orders start={three} lastColumnFills />);
    act(() => handle("Amount").focus());
    press("ArrowRight", { altKey: true });
    expect(sortButton("Amount")).toHaveFocus();
  });

  it("is not there without it", () => {
    render(<Orders start={three} />);
    expect(cols()).toEqual(["100px", "120px", "140px"]);
    expect(least()).toBe("");
    expect(screen.getAllByRole("separator")).toHaveLength(3);
  });
});

describe("Development warnings", () => {
  const warnings = (node: React.ReactElement) => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    render(node);
    return warn.mock.calls.flat().join("\n");
  };

  it("says what is missing", () => {
    expect(warnings(<Orders columns={undefined} />)).toContain("without `columns`");
    expect(warnings(<Orders onColumnsChange={undefined} />)).toContain("without `onColumnsChange`");
    expect(warnings(<Orders resizableColumns={false} lastColumnFills />)).toContain("`lastColumnFills` is set without `resizableColumns`");
  });

  it("is quiet otherwise", () => expect(warnings(<Orders />)).toBe(""));
});
