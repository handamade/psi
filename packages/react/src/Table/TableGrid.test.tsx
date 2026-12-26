import { act, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Table } from "./Table.js";
import type { TableProps, TableSortState } from "./Table.js";
import { TableBody } from "./TableBody.js";
import { TableCaption } from "./TableCaption.js";
import { TableCell } from "./TableCell.js";
import { TableContainer } from "./TableContainer.js";
import { TableHead } from "./TableHead.js";
import { TableHeaderCell } from "./TableHeaderCell.js";
import { TableRow } from "./TableRow.js";

/** D220. What a key does; where it scrolls to is in table-grid.interaction.spec.ts. */

const IDS = ["a", "b", "c"];
const press = (key: string, init: Record<string, unknown> = {}) => fireEvent.keyDown(document.activeElement!, { key, ...init });
/** "row,column" of the cell with the focus, the header being row 0; "*" when a control in it has it. */
const at = () => {
  const cell = document.activeElement!.closest<HTMLTableCellElement>("td, th");
  if (!cell) return document.activeElement!.tagName;
  return `${(cell.parentElement as HTMLTableRowElement).rowIndex},${cell.cellIndex}${cell === document.activeElement ? "" : "*"}`;
};
const edges = () => [...document.querySelectorAll<HTMLElement>("[data-psi-table-grid-edge]")];
const tabIn = () => act(() => edges()[0].focus());

function Grid({ ids = IDS, extra, caption, ...props }: { ids?: string[]; extra?: (id: string) => ReactNode; caption?: ReactNode } & Partial<TableProps>) {
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const [sort, setSort] = useState<TableSortState | null>(null);
  return (
    <Table grid selectable selected={selected} onSelectionChange={setSelected} sortable sort={sort} onSortChange={setSort} {...props}>
      {caption}
      <TableHead>
        <TableRow>
          <TableHeaderCell>Name</TableHeaderCell>
          <TableHeaderCell sortKey="v">Value</TableHeaderCell>
          <TableHeaderCell>Do</TableHeaderCell>
        </TableRow>
      </TableHead>
      <TableBody>
        {ids.map((id) => (
          <TableRow key={id} rowId={id}>
            <TableCell rowHeader>{id}</TableCell>
            <TableCell numeric>1</TableCell>
            <TableCell>{extra ? extra(id) : <button>Open {id}</button>}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

afterEach(() => vi.useRealTimers());

describe("Table without grid", () => {
  it("renders as before: no role, no edges, no aria-selected", () => {
    const { container } = render(<Grid grid={false} />);
    expect(container.querySelector("table")!.hasAttribute("role")).toBe(false);
    expect(edges()).toHaveLength(0);
    expect(container.querySelector("[aria-selected], [aria-multiselectable]")).toBeNull();
    expect(container.firstElementChild!.tagName).toBe("TABLE");
  });
});

describe("Table grid roles", () => {
  it("is a grid, and says what is selected where rows can be", () => {
    render(<Grid />);
    const grid = screen.getByRole("grid");
    expect(grid.getAttribute("aria-multiselectable")).toBe("true");
    const row = grid.querySelector('[data-row-id="b"]')!;
    expect(row.getAttribute("aria-selected")).toBe("false");
    fireEvent.click(row.querySelector("input")!);
    expect(row.getAttribute("aria-selected")).toBe("true");
    expect(grid.querySelector("thead tr")!.hasAttribute("aria-selected")).toBe(false);
  });

  it("says nothing of selection where rows cannot be selected", () => {
    render(<Grid selectable={false} />);
    expect(screen.getByRole("grid").hasAttribute("aria-multiselectable")).toBe(false);
    expect(document.querySelector("[aria-selected]")).toBeNull();
  });

  it("leaves the role to the app", () => {
    render(<Grid role="treegrid" />);
    expect(screen.getByRole("treegrid")).toBeTruthy();
  });
});

describe("Table grid keys", () => {
  it("starts at the first cell of the body, whose one control takes the focus", () => {
    render(<Grid />);
    tabIn();
    expect(at()).toBe("1,0*");
    expect(document.activeElement!.tagName).toBe("INPUT");
  });

  it("goes from cell to cell with the arrows and stops at the edges", () => {
    render(<Grid />);
    tabIn();
    press("ArrowLeft");
    expect(at()).toBe("1,0*");
    press("ArrowRight");
    expect(at()).toBe("1,1");
    press("ArrowDown");
    expect(at()).toBe("2,1");
    press("End");
    expect(at()).toBe("2,3*");
    press("ArrowRight");
    expect(at()).toBe("2,3*");
    press("Home");
    expect(at()).toBe("2,0*");
    press("End", { ctrlKey: true });
    expect(at()).toBe("3,3*");
    press("ArrowDown");
    expect(at()).toBe("3,3*");
    press("Home", { ctrlKey: true });
    expect(at()).toBe("1,0*");
    press("ArrowUp");
    expect(at()).toBe("0,0*");
    press("ArrowUp");
    expect(at()).toBe("0,0*");
  });

  it("turns left and right in a table that reads right to left", () => {
    render(<div dir="rtl" style={{ direction: "rtl" }}><Grid style={{ direction: "rtl" }} /></div>);
    tabIn();
    press("ArrowLeft");
    expect(at()).toBe("1,1");
    press("ArrowRight");
    expect(at()).toBe("1,0*");
  });

  it("leaves keys with a modifier alone", () => {
    render(<Grid />);
    tabIn();
    press("ArrowRight");
    for (const init of [{ altKey: true }, { metaKey: true }, { ctrlKey: true }, { shiftKey: true }]) {
      expect(press("ArrowRight", init)).toBe(true);
      expect(at()).toBe("1,1");
    }
  });

  it("lets the app keep a key, and calls its handler first", () => {
    const seen = vi.fn((e: React.KeyboardEvent) => e.key === "ArrowDown" && e.preventDefault());
    render(<Grid onKeyDown={seen} />);
    tabIn();
    press("ArrowDown");
    expect(at()).toBe("1,0*");
    press("ArrowRight");
    expect(at()).toBe("1,1");
    expect(seen).toHaveBeenCalledTimes(2);
  });

  it("has one focusable cell at a time and leaves the controls' own tabindex", () => {
    render(<Grid />);
    tabIn();
    press("ArrowRight");
    press("ArrowDown");
    expect(document.querySelectorAll("td[tabindex], th[tabindex]")).toHaveLength(1);
    expect(document.querySelectorAll("button[tabindex], input[tabindex]")).toHaveLength(0);
  });

  it("goes out through the element after it with Tab, and before it with Shift+Tab", () => {
    render(<Grid />);
    tabIn();
    press("ArrowRight");
    press("Tab");
    expect(document.activeElement).toBe(edges()[1]);
    // What the browser does next is in the interaction spec.
    act(() => (document.activeElement as HTMLElement).blur());
  });

  it("comes back to the cell it was left at", () => {
    vi.useFakeTimers();
    render(<><Grid /><button>After</button></>);
    tabIn();
    press("ArrowDown");
    press("ArrowRight");
    press("Tab");
    act(() => vi.runAllTimers());
    act(() => screen.getByText("After").focus());
    act(() => edges()[1].focus());
    expect(at()).toBe("2,1");
  });

  it("selects the row with Shift+Space on a cell", () => {
    render(<Grid />);
    tabIn();
    press("ArrowDown");
    press("ArrowRight");
    press(" ", { shiftKey: true });
    expect(document.querySelector('[data-row-id="b"]')!.getAttribute("aria-selected")).toBe("true");
    press(" ", { shiftKey: true });
    expect(document.querySelector('[data-row-id="b"]')!.getAttribute("aria-selected")).toBe("false");
  });

  it("keeps the column over a cell that covers several", () => {
    render(
      <Table grid>
        <TableBody>
          <TableRow><TableCell>a</TableCell><TableCell>b</TableCell><TableCell>c</TableCell></TableRow>
          <TableRow><TableCell colSpan={3}>Group</TableCell></TableRow>
          <TableRow><TableCell>d</TableCell><TableCell>e</TableCell><TableCell>f</TableCell></TableRow>
        </TableBody>
      </Table>,
    );
    tabIn();
    press("ArrowRight");
    press("ArrowDown");
    expect(at()).toBe("1,0");
    press("ArrowDown");
    expect(at()).toBe("2,1");
  });

  it("finds its way around a cell over several rows", () => {
    render(
      <Table grid>
        <TableBody>
          <TableRow><TableCell rowSpan={2}>a</TableCell><TableCell>b</TableCell></TableRow>
          <TableRow><TableCell>c</TableCell></TableRow>
          <TableRow><TableCell>d</TableCell><TableCell>e</TableCell></TableRow>
        </TableBody>
      </Table>,
    );
    tabIn();
    press("ArrowDown");
    expect(document.activeElement!.textContent).toBe("d");
    press("ArrowUp");
    expect(document.activeElement!.textContent).toBe("a");
    press("ArrowRight");
    press("ArrowDown");
    expect(document.activeElement!.textContent).toBe("c");
    press("ArrowLeft");
    expect(document.activeElement!.textContent).toBe("a");
  });

  it("sorts by an empty sortKey too, which is a key like any other", () => {
    const sorted = vi.fn();
    render(
      <Table grid aria-label="Orders" sortable sort={null} onSortChange={sorted}>
        <TableHead><TableRow><TableHeaderCell sortKey="">Id</TableHeaderCell></TableRow></TableHead>
        <TableBody><TableRow><TableCell>a</TableCell></TableRow></TableBody>
      </Table>,
    );
    tabIn();
    press("ArrowUp");
    expect(document.activeElement!.tagName).toBe("BUTTON");
    fireEvent.click(document.activeElement!);
    expect(sorted).toHaveBeenCalledWith({ key: "", direction: "asc" });
  });

  it("does nothing for a table without rows", () => {
    render(<Table grid><TableBody>{null}</TableBody></Table>);
    tabIn();
    expect(document.activeElement).toBe(edges()[0]);
  });
});

describe("a cell and what is in it", () => {
  const toDo = (extra: ReactNode) => {
    const utils = render(<Grid extra={() => extra} />);
    tabIn();
    press("End");
    return utils;
  };

  it("takes the focus itself with several controls; Enter goes in, Tab through them, Escape out", () => {
    toDo(<><button>One</button><button>Two</button></>);
    expect(at()).toBe("1,3");
    press("Enter");
    expect(document.activeElement!.textContent).toBe("One");
    press("ArrowDown");
    expect(document.activeElement!.textContent).toBe("One");
    press("Escape");
    expect(at()).toBe("1,3");
    press("F2");
    expect(document.activeElement!.textContent).toBe("One");
    act(() => screen.getAllByText("Two")[0].focus());
    press("Tab");
    expect(document.activeElement).toBe(edges()[1]);
  });

  it("moves Tab between buttons itself, for Safari, and leaves the parts of a field to the browser", () => {
    render(<Grid extra={() => <><button>One</button><input type="date" aria-label="Day" /><button>Two</button></>} />);
    tabIn();
    press("End");
    press("Enter");
    expect(document.activeElement).toHaveTextContent("One");
    // To a field: the browser's own Tab.
    expect(press("Tab")).toBe(true);
    act(() => screen.getAllByLabelText("Day")[0].focus());
    expect(press("Tab")).toBe(true);
    act(() => screen.getAllByText("Two")[0].focus());
    expect(press("Tab", { shiftKey: true })).toBe(true);
  });

  it("goes back to the cell with Shift+Tab from its first control", () => {
    toDo(<><button>One</button><button>Two</button></>);
    press("Enter");
    press("Tab", { shiftKey: true });
    expect(at()).toBe("1,3");
  });

  it("takes the focus itself for a control that uses the arrow keys, or has text beside it", () => {
    const { unmount } = toDo(<input aria-label="Amount" />);
    expect(at()).toBe("1,3");
    press("Enter");
    expect(at()).toBe("1,3*");
    expect(press("ArrowLeft")).toBe(true);
    expect(at()).toBe("1,3*");
    unmount();
    toDo(<>Paid <button>Undo</button></>);
    expect(at()).toBe("1,3");
  });

  it("goes past a menu's button with the arrows, before the button opens", () => {
    const open = vi.fn();
    toDo(<button aria-haspopup="menu" onKeyDown={open}>More</button>);
    expect(at()).toBe("1,3*");
    press("ArrowDown");
    expect(at()).toBe("2,3*");
    expect(open).not.toHaveBeenCalled();
    press("Enter");
    expect(open).toHaveBeenCalledTimes(1);
  });

  it("stops at an open detail and goes into it", () => {
    render(
      <Table grid expandable expanded={new Set(["a"])} onExpandedChange={() => {}}>
        <TableBody>
          <TableRow rowId="a" detail={<button>Edit</button>}><TableCell>a</TableCell></TableRow>
          <TableRow rowId="b"><TableCell>b</TableCell></TableRow>
        </TableBody>
      </Table>,
    );
    tabIn();
    press("ArrowDown");
    expect(at()).toBe("1,0");
    press("Enter");
    expect(document.activeElement!.textContent).toBe("Edit");
    press("Escape");
    press("ArrowDown");
    expect(at()).toBe("2,0");
  });

  it("goes to a caption's controls first", () => {
    render(<Grid caption={<TableCaption>Trades <button>Info</button></TableCaption>} />);
    tabIn();
    expect(document.activeElement!.textContent).toBe("Info");
    press("Tab");
    expect(at()).toBe("1,0*");
    press("Tab", { shiftKey: true });
    expect(document.activeElement!.textContent).toBe("Info");
  });
});

describe("a grid whose rows change", () => {
  it("keeps the focus on the same cell through a new order", () => {
    const { rerender } = render(<Grid />);
    tabIn();
    press("ArrowRight");
    const cell = document.activeElement;
    rerender(<Grid ids={["c", "b", "a"]} />);
    expect(document.activeElement).toBe(cell);
    expect(at()).toBe("3,1");
    press("ArrowUp");
    expect(at()).toBe("2,1");
  });

  it("goes to the row that took the place of a removed one, and never onto its control", async () => {
    const { rerender } = render(<Grid />);
    tabIn();
    press("ArrowDown");
    press("End");
    expect(at()).toBe("2,3*");
    await act(async () => rerender(<Grid ids={["a", "c"]} />));
    expect(at()).toBe("2,3");
    expect(document.activeElement!.closest("tr")!.dataset.rowId).toBe("c");
    await act(async () => rerender(<Grid ids={["a"]} />));
    expect(at()).toBe("1,3");
    press("Enter");
    expect(at()).toBe("1,3*");
  });

  it("leaves the focus alone once the person has left with a press on the page", async () => {
    vi.useFakeTimers();
    const { rerender } = render(<Grid />);
    tabIn();
    press("ArrowDown");
    act(() => (document.activeElement as HTMLElement).blur());
    act(() => vi.runAllTimers());
    vi.useRealTimers();
    await act(async () => rerender(<Grid ids={["a", "c"]} />));
    expect(document.activeElement).toBe(document.body);
  });

  it("starts near the last place when that row is gone", async () => {
    const { rerender } = render(<><Grid /><button>After</button></>);
    tabIn();
    press("ArrowDown");
    act(() => screen.getByText("After").focus());
    await act(async () => rerender(<><Grid ids={["a", "c"]} /><button>After</button></>));
    expect(document.activeElement!.textContent).toBe("After");
    tabIn();
    expect(document.activeElement!.closest("tr")!.dataset.rowId).toBe("c");
  });
});

describe("a grid and what else moves the focus", () => {
  const End = ({ off, gone, onOpen }: { off?: boolean; gone?: boolean; onOpen?: () => void }) => (
    <Grid ids={gone ? ["b", "c"] : IDS} extra={(id) => <button disabled={off && id === "a"} onClick={onOpen}>Open {id}</button>} />
  );

  it("goes to the cell when the button in it is turned off", async () => {
    const { rerender } = render(<End />);
    tabIn();
    press("End");
    expect(at()).toBe("1,3*");
    await act(async () => rerender(<End off />));
    expect(at()).toBe("1,3");
    press("ArrowDown");
    expect(at()).toBe("2,3*");
  });

  it.each(["at once", "after the row has gone"])("comes back from a dialog that removed the row, closed %s", async (when) => {
    const page = (gone: boolean) => <><End gone={gone} /><dialog open><button>Yes</button></dialog></>;
    const { rerender } = render(page(false));
    tabIn();
    press("End");
    act(() => screen.getByText("Yes").focus());
    const close = () => {
      (document.activeElement as HTMLElement).blur();
      document.querySelector("dialog")!.dispatchEvent(new Event("close"));
    };
    if (when === "at once") close();
    await act(async () => rerender(page(true)));
    if (when !== "at once") {
      expect(document.activeElement).toHaveTextContent("Yes");
      close();
    }
    await act(() => new Promise((r) => setTimeout(r, 5)));
    expect(at()).toBe("1,3");
    expect(document.activeElement!.closest("tr")!.dataset.rowId).toBe("b");
  });

  it("works when it becomes a grid with the focus already in it", () => {
    const { rerender } = render(<Grid grid={false} />);
    act(() => screen.getByText("Open a").focus());
    rerender(<Grid />);
    press("ArrowDown");
    expect(at()).toBe("2,3*");
  });

  it("goes on from a caption that has the focus itself", () => {
    render(<Grid caption={<TableCaption tabIndex={-1}>Trades</TableCaption>} />);
    act(() => document.querySelector("caption")!.focus());
    press("Tab", { shiftKey: true });
    expect(document.activeElement).toBe(edges()[0]);
    act(() => document.querySelector("caption")!.focus());
    press("Tab");
    expect(at()).toBe("1,0*");
  });

  it("leaves a key to an input method", () => {
    render(<Grid extra={() => <input aria-label="Name" />} />);
    tabIn();
    press("End");
    press("Enter");
    press("Escape", { isComposing: true });
    expect(at()).toBe("1,3*");
    press("Escape");
    expect(at()).toBe("1,3");
  });

  it("asks the app's onKeyDown first on a menu's button too", () => {
    const own = vi.fn((e: { key: string; preventDefault: () => void }) => e.key === "ArrowDown" && e.preventDefault());
    render(<Grid onKeyDown={own} extra={() => <button aria-haspopup="menu">More</button>} />);
    tabIn();
    press("End");
    own.mockClear();
    press("ArrowDown");
    expect(at()).toBe("1,3*");
    expect(own).toHaveBeenCalledTimes(1);
    press("ArrowLeft");
    expect(at()).toBe("1,2");
  });

  it("selects the row with Shift+Space on a button, which does not get the key", () => {
    render(<Grid />);
    tabIn();
    press("End");
    expect(press(" ", { shiftKey: true })).toBe(false);
    expect(fireEvent.keyUp(document.activeElement!, { key: " ", shiftKey: true })).toBe(false);
    expect(document.querySelector("[data-row-id=a]")).toHaveAttribute("aria-selected", "true");
    // A plain Space is the button's.
    expect(press(" ")).toBe(true);
    expect(fireEvent.keyUp(document.activeElement!, { key: " " })).toBe(true);
  });

  it("selects nothing in a table that is not selectable", () => {
    const change = vi.fn();
    render(<Grid selectable={false} selected={new Set()} onSelectionChange={change} />);
    tabIn();
    press("ArrowRight");
    press(" ", { shiftKey: true });
    expect(change).not.toHaveBeenCalled();
  });
});

describe("a grid in a TableContainer", () => {
  it("takes the container's Tab stop, and gives it back", () => {
    const { rerender } = render(<TableContainer aria-label="Trades"><Grid /></TableContainer>);
    expect(screen.getByRole("region").tabIndex).toBe(-1);
    rerender(<TableContainer aria-label="Trades"><Grid grid={false} /></TableContainer>);
    expect(screen.getByRole("region").tabIndex).toBe(0);
  });

  it("does not for a grid inside one of its rows", () => {
    render(
      <TableContainer aria-label="Trades">
        <Table><TableBody><TableRow><TableCell><Grid /></TableCell></TableRow></TableBody></Table>
      </TableContainer>,
    );
    expect(screen.getByRole("region").tabIndex).toBe(0);
  });
});
