import { afterEach, describe, expect, it, vi } from "vitest";
import { useState } from "react";
import type { ReactNode } from "react";
import { render, screen, within } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import userEvent from "@testing-library/user-event";
import { PsiProvider, Table, TableBody, TableCell, TableHead, TableHeaderCell, TableRow } from "../index.js";
import type { TableProps } from "../index.js";

/** Rows that open in place (D200). */

const NAMES = ["Acme", "Borealis", "Corvid"];

interface HarnessProps extends Partial<TableProps> {
  initial?: string[];
  rowHeader?: boolean;
  /** Ids of the rows that have a detail. */
  detailed?: string[];
  detail?: (name: string) => ReactNode;
  onSets?: (ids: string[]) => void;
}

function Harness({ initial = [], rowHeader = true, detailed = NAMES, detail = (name) => <p>{`${name} in full`}</p>, onSets, ...props }: HarnessProps) {
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set(initial));
  return (
    <Table
      expandable
      expanded={open}
      onExpandedChange={(next) => {
        setOpen(next);
        onSets?.([...next]);
      }}
      {...props}
    >
      <TableHead>
        <TableRow><TableHeaderCell>Name</TableHeaderCell><TableHeaderCell numeric>Seats</TableHeaderCell></TableRow>
      </TableHead>
      <TableBody>
        {NAMES.map((name, i) => (
          <TableRow key={name} rowId={name} detail={detailed.includes(name) ? detail(name) : undefined}>
            <TableCell rowHeader={rowHeader}>{name}</TableCell>
            <TableCell numeric>{i}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

const button = (name: string) => screen.getByRole("button", { name: `Details of row ${name}` });
const all = () => screen.getByRole("button", { name: "Details of every row" });

afterEach(() => vi.restoreAllMocks());

describe("rows that open", () => {
  it("adds nothing to a table that is not expandable, whatever its rows hold", () => {
    const { container } = render(
      <Table>
        <TableBody><TableRow rowId="a" detail={<p>more</p>}><TableCell>A</TableCell></TableRow></TableBody>
      </Table>,
    );
    expect(container.querySelectorAll("tr")).toHaveLength(1);
    expect(container.querySelectorAll("td")).toHaveLength(1);
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("names each button by its row header, and says closed", () => {
    render(<Harness />);
    expect(button("Acme").getAttribute("aria-expanded")).toBe("false");
    expect(button("Acme").hasAttribute("aria-controls")).toBe(false);
    expect(screen.queryByText("Acme in full")).toBeNull();
  });

  it("names a row without a row header by its position", () => {
    render(<Harness rowHeader={false} />);
    expect(button("2")).toBeTruthy();
  });

  it("opens under its own row, keeps its name, and says open", async () => {
    const { container } = render(<Harness />);
    await userEvent.click(button("Borealis"));
    expect(button("Borealis").getAttribute("aria-expanded")).toBe("true");
    const row = container.querySelector('tr[data-row-id="Borealis"]')!;
    expect(row.hasAttribute("data-expanded")).toBe(true);
    const detail = row.nextElementSibling!;
    expect(detail.hasAttribute("data-psi-table-detail")).toBe(true);
    expect(detail.id).toBe(button("Borealis").getAttribute("aria-controls"));
    expect(detail.textContent).toBe("Borealis in full");
    expect(button("Borealis")).toHaveFocus();
  });

  it("leaves an app's own data-expanded alone", () => {
    const { container } = render(<Table aria-label="Own"><TableBody><TableRow data-expanded={false}><TableCell>a</TableCell></TableRow></TableBody></Table>);
    const row = container.querySelector("tr")!;
    expect(row.getAttribute("data-expanded")).toBe("false");
    expect(row.className).not.toContain("rowOpen");
  });

  it("warns once when a row with a rowSpan cell is open", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const at = () => (
      <Table expandable expanded={new Set(["a"])} onExpandedChange={() => {}} aria-label="Spans">
        <TableBody>
          <TableRow rowId="a" detail="More"><TableCell rowSpan={2}>group</TableCell><TableCell>a</TableCell></TableRow>
          <TableRow rowId="b"><TableCell>b</TableCell></TableRow>
        </TableBody>
      </Table>
    );
    const { rerender } = render(at());
    rerender(at());
    expect(warn.mock.calls.filter(([m]) => String(m).includes("rowSpan"))).toHaveLength(1);
    warn.mockRestore();
  });

  it("holds several open at once, and closes one alone", async () => {
    const sets = vi.fn();
    render(<Harness onSets={sets} />);
    await userEvent.click(button("Acme"));
    await userEvent.click(button("Corvid"));
    expect(sets).toHaveBeenLastCalledWith(["Acme", "Corvid"]);
    await userEvent.click(button("Acme"));
    expect(sets).toHaveBeenLastCalledWith(["Corvid"]);
    expect(screen.queryByText("Acme in full")).toBeNull();
    expect(screen.getByText("Corvid in full")).toBeTruthy();
  });

  it("opens from the keyboard", async () => {
    render(<Harness expandAll={false} />);
    await userEvent.tab();
    expect(button("Acme")).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    expect(screen.getByText("Acme in full")).toBeTruthy();
    await userEvent.keyboard(" ");
    expect(screen.queryByText("Acme in full")).toBeNull();
  });

  it("spans every column, a checkbox column and the button's own included", () => {
    const { container, rerender } = render(<Harness initial={["Acme"]} />);
    const cell = () => container.querySelector<HTMLTableCellElement>("[data-psi-table-detail] > td")!;
    expect(cell().colSpan).toBe(3);
    rerender(<Harness initial={["Acme"]} selectable selected={new Set()} onSelectionChange={() => {}} />);
    expect(cell().colSpan).toBe(4);
  });

  it("counts the columns of cells inside a component of the app's own", () => {
    const Pair = () => (<><TableCell>a</TableCell><TableCell colSpan={2}>b</TableCell></>);
    const { container } = render(
      <Table expandable expanded={new Set(["x"])} onExpandedChange={() => {}}>
        <TableBody><TableRow rowId="x" detail="more"><Pair /></TableRow></TableBody>
      </Table>,
    );
    expect(container.querySelector<HTMLTableCellElement>("[data-psi-table-detail] > td")!.colSpan).toBe(4);
  });

  it("puts the checkbox first, then the button, in the header and the rows", () => {
    const { container } = render(<Harness selectable selected={new Set()} onSelectionChange={() => {}} />);
    for (const row of container.querySelectorAll("tr")) {
      expect(row.cells[0].querySelector('input[type="checkbox"]')).not.toBeNull();
      expect(row.cells[1].querySelector("button[aria-expanded]")).not.toBeNull();
    }
  });

  it("gives a row without a detail an empty cell", () => {
    const { container } = render(<Harness detailed={["Acme"]} initial={["Borealis"]} />);
    const row = container.querySelector<HTMLTableRowElement>('tr[data-row-id="Borealis"]')!;
    expect(row.cells).toHaveLength(3);
    expect(row.cells[0].childElementCount).toBe(0);
    expect(row.hasAttribute("data-expanded")).toBe(false);
    expect(container.querySelector("[data-psi-table-detail]")).toBeNull();
  });

  it.each([[null], [false], [""]])("takes %j for no detail", (nothing) => {
    render(<Harness detail={() => nothing} />);
    expect(screen.queryByRole("button", { name: /Details of row/ })).toBeNull();
  });

  it("keeps the row's other props on the row itself", () => {
    const { container } = render(
      <Table expandable expanded={new Set(["x"])} onExpandedChange={() => {}}>
        <TableBody><TableRow rowId="x" detail="more" className="mine" data-mine=""><TableCell>x</TableCell></TableRow></TableBody>
      </Table>,
    );
    expect(container.querySelectorAll("[data-mine]")).toHaveLength(1);
    expect(container.querySelector("[data-psi-table-detail]")!.classList.contains("mine")).toBe(false);
  });

  it("shows an open row in a server render", () => {
    const html = renderToString(<Harness initial={["Acme"]} />);
    expect(html).toContain("Acme in full");
    expect(html).toMatch(/colSpan="3"/i);
  });

  it("warns without onExpandedChange, and once for a row without a rowId", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    render(
      <Table expandable>
        <TableBody><TableRow><TableCell>x</TableCell></TableRow></TableBody>
      </Table>,
    );
    const said = warn.mock.calls.map((c) => String(c[0]));
    expect(said.some((s) => s.includes("without `onExpandedChange`"))).toBe(true);
    expect(said.filter((s) => s.includes("no `rowId`"))).toHaveLength(1);
  });

  it("does not take an open row's detail for a row without a rowId", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    render(<Harness initial={NAMES} />);
    expect(warn).not.toHaveBeenCalled();
  });
});

describe("the button that opens every row", () => {
  it("opens the rows that have a detail, then closes them", async () => {
    const sets = vi.fn();
    render(<Harness onSets={sets} detailed={["Acme", "Corvid"]} />);
    expect(all().getAttribute("aria-expanded")).toBe("false");
    await userEvent.click(all());
    expect(sets).toHaveBeenLastCalledWith(["Acme", "Corvid"]);
    expect(all().getAttribute("aria-expanded")).toBe("true");
    await userEvent.click(all());
    expect(sets).toHaveBeenLastCalledWith([]);
  });

  it("with some open opens the rest, and says closed until all are", async () => {
    render(<Harness initial={["Acme"]} />);
    expect(all().getAttribute("aria-expanded")).toBe("false");
    await userEvent.click(all());
    expect(screen.getAllByText(/in full/)).toHaveLength(3);
  });

  it("leaves ids of rows that are not on the page", async () => {
    const sets = vi.fn();
    render(<Harness initial={["elsewhere", ...NAMES]} onSets={sets} />);
    await userEvent.click(all());
    expect(sets).toHaveBeenLastCalledWith(["elsewhere"]);
  });

  it("is an empty cell with expandAll={false}", () => {
    const { container } = render(<Harness expandAll={false} />);
    expect(screen.queryByRole("button", { name: "Details of every row" })).toBeNull();
    expect(container.querySelector("thead tr")!.children).toHaveLength(3);
    expect(container.querySelector("thead tr")!.firstElementChild!.tagName).toBe("TD");
  });

  it("spans every header row", () => {
    const { container } = render(
      <Table expandable expanded={new Set()} onExpandedChange={() => {}}>
        <TableHead>
          <TableRow><TableHeaderCell colSpan={2}>Group</TableHeaderCell></TableRow>
          <TableRow><TableHeaderCell>a</TableHeaderCell><TableHeaderCell>b</TableHeaderCell></TableRow>
        </TableHead>
        <TableBody><TableRow rowId="x" detail="more"><TableCell>1</TableCell><TableCell>2</TableCell></TableRow></TableBody>
      </Table>,
    );
    expect(container.querySelector<HTMLTableCellElement>("thead th")!.rowSpan).toBe(2);
  });
});

describe("words of open rows", () => {
  it("takes the labels from its props", () => {
    render(<Harness expandAllLabel="Alle Zeilen" expandRowLabel="Einzelheiten zu" />);
    expect(screen.getByRole("button", { name: "Alle Zeilen" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Einzelheiten zu Acme" })).toBeTruthy();
  });

  it("takes them from PsiProvider", () => {
    render(
      <PsiProvider words={{ Table: { expandAllLabel: "Alle Zeilen", expandRowLabel: "Einzelheiten zu" } }}>
        <Harness />
      </PsiProvider>,
    );
    expect(screen.getByRole("button", { name: "Alle Zeilen" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Einzelheiten zu Acme" })).toBeTruthy();
  });
});

describe("a table in a detail", () => {
  it("has its own names and rows; the outer button does not open its rows", async () => {
    const inner = vi.fn();
    render(
      <Harness
        initial={["Acme"]}
        detail={(name) => (
          <Table aria-label={`Legs of ${name}`} expandable expanded={new Set()} onExpandedChange={inner}>
            <TableBody><TableRow rowId="leg" detail="deep"><TableCell rowHeader>Near</TableCell></TableRow></TableBody>
          </Table>
        )}
      />,
    );
    const legs = screen.getByRole("table", { name: "Legs of Acme" });
    expect(within(legs).getByRole("button", { name: "Details of row Near" })).toBeTruthy();
    await userEvent.click(all());
    expect(inner).not.toHaveBeenCalled();
    expect(screen.getAllByRole("table", { name: /Legs of/ })).toHaveLength(3);
  });
});
