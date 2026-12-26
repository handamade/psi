import { act, fireEvent, render, screen } from "@testing-library/react";
import { StrictMode, memo, useState } from "react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Table } from "./Table.js";
import type { TableProps } from "./Table.js";
import { TableBody } from "./TableBody.js";
import { TableCell } from "./TableCell.js";
import { TableHead } from "./TableHead.js";
import { TableHeaderCell } from "./TableHeaderCell.js";
import { TableRow } from "./TableRow.js";

/** D221. jsdom has no layout, so these place the body themselves: `scrollTo` says how
 * far it is above the 768px window. What a browser makes of it is in
 * table-many-rows.interaction.spec.ts. */

const IDS = Array.from({ length: 1000 }, (_, i) => `r${i}`);
const SIZE = 40;
const EVERY = 768 / SIZE + 1;

let above = 0;
const renders = vi.fn();
const body = () => document.querySelector("tbody")!;
const rows = () => [...body().rows].filter((row) => row.getAttribute("aria-hidden") !== "true");
const ids = () => rows().map((row) => row.dataset.rowId);
const gaps = () => [...body().rows].map((row) => (row.getAttribute("aria-hidden") === "true" ? Number.parseFloat(row.cells[0].style.height) / SIZE : row.dataset.rowId)).filter((row) => typeof row === "number");
const scrollTo = (row: number) => {
  above = row * SIZE;
  act(() => void document.dispatchEvent(new Event("scroll")));
};
const press = (key: string, init: Record<string, unknown> = {}) => act(() => void fireEvent.keyDown(document.activeElement!, { key, ...init }));
const focused = () => document.activeElement!.closest("tr")?.dataset.rowId;

const Row = memo(function Row({ id }: { id: string }) {
  renders(id);
  return (
    <TableRow>
      <TableCell rowHeader>{id}</TableCell>
      <TableCell><button>Open {id}</button></TableCell>
    </TableRow>
  );
});

function Many({ rows = IDS, total = false, ...props }: Partial<TableProps> & { total?: boolean }) {
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  return (
    <Table rows={rows} selected={selected} onSelectionChange={setSelected} {...props}>
      <TableHead>
        <TableRow>
          <TableHeaderCell>Name</TableHeaderCell>
          <TableHeaderCell>Do</TableHeaderCell>
        </TableRow>
      </TableHead>
      <TableBody>{(id) => <Row id={id} />}</TableBody>
      {total && (
        <TableBody>
          <TableRow rowId="total">
            <TableCell>Total</TableCell>
            <TableCell>1,000</TableCell>
          </TableRow>
        </TableBody>
      )}
    </Table>
  );
}

beforeEach(() => {
  above = 0;
  renders.mockClear();
  vi.spyOn(HTMLTableSectionElement.prototype, "getBoundingClientRect").mockImplementation(() => new DOMRect(0, -above, 500, 1000 * SIZE));
  // jsdom scrolls nothing.
  Element.prototype.scrollIntoView ??= () => {};
});
afterEach(() => vi.restoreAllMocks());

const settle = () => act(() => new Promise<void>((done) => setTimeout(done)));

describe("Table rows", () => {
  it("draws the rows in view, a few more, and the room of the rest", () => {
    render(<Many />);
    expect(rows().length).toBeLessThan(EVERY + 8);
    expect(ids()[0]).toBe("r0");
    expect(rows().length + gaps()[0]).toBe(1000);
    scrollTo(500);
    expect(ids()).toContain("r500");
    expect(ids()).toContain("r519");
    expect(ids()).not.toContain("r0");
    expect(rows().length).toBeLessThan(EVERY + 14);
    expect(gaps()).toHaveLength(2);
    expect(gaps()[0]).toBe(Number(ids()[0]!.slice(1)));
    scrollTo(980);
    expect(ids().at(-1)).toBe("r999");
    expect(gaps()).toHaveLength(1);
  });

  it("keeps the rows that stay when it scrolls, and renders none of them again", () => {
    render(<Many />);
    const stays = document.querySelector('[data-row-id="r15"]');
    renders.mockClear();
    scrollTo(10);
    expect(document.querySelector('[data-row-id="r15"]')).toBe(stays);
    expect(renders.mock.calls.flat()).not.toContain("r15");
    expect(renders).toHaveBeenCalled();
  });

  it("says how many rows there are and which ones these are, header and total included", () => {
    render(<Many total />);
    const table = screen.getByRole("table");
    expect(table.getAttribute("aria-rowcount")).toBe("1002");
    expect(table.querySelector("thead tr")!.getAttribute("aria-rowindex")).toBe("1");
    expect(rows()[0].getAttribute("aria-rowindex")).toBe("2");
    expect(document.querySelector('[data-row-id="total"]')!.getAttribute("aria-rowindex")).toBe("1002");
  });

  it("takes the numbers off again when the list goes", () => {
    const { rerender } = render(<Table rows={["a"]}><TableHead><TableRow><TableHeaderCell>N</TableHeaderCell></TableRow></TableHead><TableBody>{(id) => <Row id={id} />}</TableBody></Table>);
    rerender(<Table><TableHead><TableRow><TableHeaderCell>N</TableHeaderCell></TableRow></TableHead><TableBody><Row id="a" /></TableBody></Table>);
    expect(document.querySelector("[aria-rowindex], [aria-rowcount]")).toBeNull();
  });

  it("follows a new order, and renders no row whose place alone changed", () => {
    const { rerender } = render(<Many />);
    renders.mockClear();
    rerender(<Many rows={[IDS[1], IDS[0], ...IDS.slice(2)]} />);
    expect(ids().slice(0, 3)).toEqual(["r1", "r0", "r2"]);
    expect(rows()[0].getAttribute("aria-rowindex")).toBe("2");
    expect(renders).not.toHaveBeenCalled();
  });

  it("copes with a list that is empty, short, or gets shorter than where it was scrolled to", () => {
    const { rerender } = render(<Many />);
    scrollTo(900);
    above = 0;
    rerender(<Many rows={["a", "b"]} />);
    expect(ids()).toEqual(["a", "b"]);
    expect(gaps()).toEqual([]);
    rerender(<Many rows={[]} />);
    expect(body().rows).toHaveLength(0);
    expect(screen.getByRole("table").getAttribute("aria-rowcount")).toBe("1");
  });

  it("draws rows on a server too", () => {
    const html = renderToString(<Many />);
    expect(html).toContain('data-row-id="r0"');
    expect(html).toContain('aria-rowcount="1001"');
    expect(html).not.toContain('data-row-id="r100"');
  });

  it("selects by the whole list, and shows its state", () => {
    const onSelectionChange = vi.fn();
    const { rerender } = render(<Many selectable selected={new Set()} onSelectionChange={onSelectionChange} />);
    const all = screen.getByRole<HTMLInputElement>("checkbox", { name: "Select all rows" });
    fireEvent.click(all);
    expect(onSelectionChange.mock.calls[0][0].size).toBe(1000);
    rerender(<Many selectable selected={new Set(IDS)} onSelectionChange={onSelectionChange} />);
    expect(all.checked).toBe(true);
    rerender(<Many selectable selected={new Set(["r900"])} onSelectionChange={onSelectionChange} />);
    expect(all.checked).toBe(false);
    expect(all.indeterminate).toBe(true);
    // Every row that is drawn is selected, and the list has more.
    rerender(<Many selectable selected={new Set(ids() as string[])} onSelectionChange={onSelectionChange} />);
    expect(all.indeterminate).toBe(true);
  });

  it("names a checkbox by the row's place in the list where there is no row header", () => {
    render(
      <Table rows={IDS} selectable selected={new Set()} onSelectionChange={() => {}}>
        <TableBody>{(id) => <TableRow><TableCell>{id}</TableCell></TableRow>}</TableBody>
      </Table>,
    );
    scrollTo(500);
    expect(document.querySelector('[data-row-id="r510"] input')!.getAttribute("aria-label")).toBe("Select row 511");
  });
});

describe("Table rows and the focus", () => {
  it("keeps the row that has it, the same element, until the focus goes elsewhere", async () => {
    render(<><Many /><button>Outside</button></>);
    const button = screen.getByRole("button", { name: "Open r2" });
    act(() => button.focus());
    scrollTo(500);
    expect(document.activeElement).toBe(button);
    expect(ids().filter((id) => id === "r2")).toHaveLength(1);
    expect(gaps().reduce((a, b) => a + b, 0) + rows().length).toBe(1000);
    scrollTo(4);
    expect(document.activeElement).toBe(button);
    scrollTo(500);
    act(() => screen.getByRole("button", { name: "Outside" }).focus());
    // Not on the way there: a grid would take the focus back.
    expect(ids()).toContain("r2");
    await settle();
    expect(ids()).not.toContain("r2");
  });

  it("keeps it when a new order takes it out of view", () => {
    const { rerender } = render(<Many />);
    const button = screen.getByRole("button", { name: "Open r2" });
    act(() => button.focus());
    rerender(<Many rows={[...IDS].reverse()} />);
    expect(document.activeElement).toBe(button);
    expect(button.closest("tr")!.getAttribute("aria-rowindex")).toBe("999");
  });
});

describe("Table rows in a grid", () => {
  const enter = () => act(() => document.querySelector<HTMLElement>("[data-psi-table-grid-edge]")!.focus());

  it("goes to rows that are not drawn", () => {
    render(<Many grid />);
    enter();
    expect(focused()).toBe("r0");
    press("End", { ctrlKey: true });
    expect(focused()).toBe("r999");
    press("ArrowUp");
    expect(focused()).toBe("r998");
    press("Home", { ctrlKey: true });
    expect(focused()).toBe("r0");
    press("ArrowUp");
    expect(document.activeElement!.closest("thead")).not.toBeNull();
    press("ArrowDown");
    expect(focused()).toBe("r0");
  });

  it("goes on where React runs its effects twice", () => {
    render(<StrictMode><Many grid /></StrictMode>);
    expect([...document.querySelectorAll("tr[data-row-id]")].slice(0, 3).map((row) => row.getAttribute("aria-rowindex"))).toEqual(["2", "3", "4"]);
    enter();
    press("ArrowDown");
    expect(focused()).toBe("r1");
  });

  it("goes on from the row with the focus when that is out of view", () => {
    render(<Many grid />);
    enter();
    press("ArrowDown");
    scrollTo(500);
    press("ArrowDown");
    expect(focused()).toBe("r2");
  });

  it("goes over the rows after the list", () => {
    render(<Many grid total />);
    enter();
    press("End", { ctrlKey: true });
    expect(focused()).toBe("total");
    press("ArrowUp");
    expect(focused()).toBe("r999");
  });

  it("comes back with Tab to a row that is no longer drawn", async () => {
    render(<><Many grid /><button>Outside</button></>);
    enter();
    press("ArrowDown");
    act(() => screen.getByRole("button", { name: "Outside" }).focus());
    await settle();
    scrollTo(500);
    expect(ids()).not.toContain("r1");
    enter();
    expect(focused()).toBe("r1");
  });

  it("goes to the row that took the place of one that is gone", async () => {
    const { rerender } = render(<Many grid />);
    enter();
    press("ArrowDown");
    scrollTo(500);
    rerender(<Many grid rows={IDS.filter((id) => id !== "r1")} />);
    await act(async () => {});
    expect(focused()).toBe("r2");
  });
});

describe("Table rows used wrongly", () => {
  it("says so when only one half is there, and for `expandable`", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    render(<Table><TableBody>{(id) => <Row id={id} />}</TableBody></Table>);
    expect(warn.mock.calls.flat().join()).toMatch(/TableBody.*function/);
    warn.mockClear();
    render(<Table rows={["a"]}><TableBody><Row id="a" /></TableBody></Table>);
    expect(warn.mock.calls.flat().join()).toMatch(/`rows` is set/);
    warn.mockClear();
    render(<Many expandable onExpandedChange={() => {}} />);
    expect(warn.mock.calls.flat().join()).toMatch(/`rows` and `expandable`/);
  });

  it("does not take a gap for a row without an id", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    render(<Many selectable />);
    expect(warn).not.toHaveBeenCalled();
  });
});

describe("Table rows of one height", () => {
  /** What each row would measure by itself, and what the table gives it. */
  const heights = (own: (id: string) => number) => {
    const real = window.getComputedStyle;
    vi.spyOn(window, "getComputedStyle").mockImplementation((el, pseudo) => {
      const style = real(el, pseudo);
      const id = (el as HTMLElement).dataset?.rowId;
      if (!id) return style;
      const body = el.parentElement!;
      const height = body.hasAttribute("data-psi-table-even") ? body.style.getPropertyValue("--_psi-table-row-even") : `${own(id)}px`;
      return new Proxy(style, { get: (target, key) => (key === "height" ? height : Reflect.get(target, key)) });
    });
  };
  const room = () => [...body().rows].filter((row) => row.ariaHidden === "true" || row.getAttribute("aria-hidden") === "true").reduce((sum, row) => sum + Number.parseFloat(row.cells[0].style.height), 0);

  it("measures it", () => {
    heights(() => 32);
    render(<Many />);
    expect(room()).toBe((1000 - rows().length) * 32);
    expect(body().hasAttribute("data-psi-table-even")).toBe(false);
  });

  it("gives every row the height of the highest, and keeps it when that one is scrolled away", () => {
    heights((id) => (id === "r3" ? 25 : 24));
    const { rerender } = render(<Many />);
    expect(body().style.getPropertyValue("--_psi-table-row-even")).toBe("25px");
    expect(room()).toBe((1000 - rows().length) * 25);
    scrollTo(500);
    rerender(<Many rows={IDS.slice(0, 990)} />);
    expect(ids()).not.toContain("r3");
    expect(room()).toBe((990 - rows().length) * 25);
  });

  it("starts from `rowHeight`, and gives it to the rows", () => {
    render(<Many rowHeight={56} />);
    expect(room()).toBe((1000 - rows().length) * 56);
    expect(body().style.getPropertyValue("--_psi-table-row-height")).toBe("56px");
  });
});

describe("Table rows and what is around them", () => {
  const Head = ({ rows = 1 }: { rows?: number }) => (
    <TableHead>
      {Array.from({ length: rows }, (_, i) => <TableRow key={i}><TableHeaderCell>Order</TableHeaderCell></TableRow>)}
    </TableHead>
  );
  const draw = (id: string) => <TableRow><TableCell rowHeader>{id}</TableCell></TableRow>;

  it("may have a body that says there is nothing", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const table = (rows: string[]) => (
      <Table rows={rows} aria-label="Orders">
        <Head />
        <TableBody>{rows.length > 0 ? draw : <TableRow><TableCell>No orders</TableCell></TableRow>}</TableBody>
      </Table>
    );
    const { rerender } = render(table([]));
    expect(screen.getByRole("table").getAttribute("aria-rowcount")).toBe("2");
    rerender(table(IDS));
    expect(screen.getByRole("table").getAttribute("aria-rowcount")).toBe("1001");
    expect(ids()[0]).toBe("r0");
    expect(warn).not.toHaveBeenCalled();
  });

  it("counts a header row that comes without the table rendering", async () => {
    let more = () => {};
    function Growing() {
      const [n, setN] = useState(1);
      more = () => setN(2);
      return <Head rows={n} />;
    }
    render(<Table rows={IDS} aria-label="Orders"><Growing /><TableBody>{draw}</TableBody></Table>);
    act(more);
    await settle();
    expect(screen.getByRole("table").getAttribute("aria-rowcount")).toBe("1002");
    expect(document.querySelector('[data-row-id="r0"]')!.getAttribute("aria-rowindex")).toBe("3");
  });

  it("keeps its place in a tab that is closed", () => {
    render(<Many />);
    scrollTo(500);
    vi.mocked(HTMLTableSectionElement.prototype.getBoundingClientRect).mockReturnValue(new DOMRect(0, 0, 0, 0));
    fireEvent.scroll(document);
    expect(ids()).toContain("r500");
  });
});
