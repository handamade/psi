import { describe, it, expect, vi } from "vitest";
import { act, render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { StrictMode, memo, useState } from "react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { Table } from "./Table.js";
import { TableHead } from "./TableHead.js";
import { TableBody } from "./TableBody.js";
import { TableRow } from "./TableRow.js";
import { TableCell } from "./TableCell.js";
import { TableHeaderCell } from "./TableHeaderCell.js";

function selectable(selected: ReadonlySet<string>, onSelectionChange = vi.fn()) {
  const utils = render(
    <Table selectable selected={selected} onSelectionChange={onSelectionChange}>
      <TableHead>
        <TableRow>
          <TableHeaderCell>Date</TableHeaderCell>
        </TableRow>
      </TableHead>
      <TableBody>
        <TableRow rowId="t1" selectLabel="Select 2026-08-05 Acme"><TableCell>a</TableCell></TableRow>
        <TableRow rowId="t2" selectLabel="Select 2026-08-06 Globex"><TableCell>b</TableCell></TableRow>
      </TableBody>
    </Table>,
  );
  return { ...utils, onSelectionChange };
}

describe("Table selection", () => {
  it("names each row checkbox from selectLabel", () => {
    selectable(new Set());
    expect(screen.getByRole("checkbox", { name: "Select 2026-08-05 Acme" })).toBeTruthy();
  });

  it("checks the rows in the selected set", () => {
    selectable(new Set(["t2"]));
    expect((screen.getByRole("checkbox", { name: "Select 2026-08-06 Globex" }) as HTMLInputElement).checked).toBe(true);
    expect((screen.getByRole("checkbox", { name: "Select 2026-08-05 Acme" }) as HTMLInputElement).checked).toBe(false);
  });

  it("adds a row to the selection", async () => {
    const { onSelectionChange } = selectable(new Set(["t1"]));
    await userEvent.click(screen.getByRole("checkbox", { name: "Select 2026-08-06 Globex" }));
    expect(onSelectionChange).toHaveBeenCalledWith(new Set(["t1", "t2"]));
  });

  it("removes a row from the selection", async () => {
    const { onSelectionChange } = selectable(new Set(["t1", "t2"]));
    await userEvent.click(screen.getByRole("checkbox", { name: "Select 2026-08-05 Acme" }));
    expect(onSelectionChange).toHaveBeenCalledWith(new Set(["t2"]));
  });

  it("marks select-all indeterminate on a partial selection", () => {
    selectable(new Set(["t1"]));
    const all = screen.getByRole("checkbox", { name: "Select all rows" }) as HTMLInputElement;
    expect(all.indeterminate).toBe(true);
    expect(all.checked).toBe(false);
  });

  it("checks select-all when every row is selected, without indeterminate", () => {
    selectable(new Set(["t1", "t2"]));
    const all = screen.getByRole("checkbox", { name: "Select all rows" }) as HTMLInputElement;
    expect(all.checked).toBe(true);
    expect(all.indeterminate).toBe(false);
  });

  it("select-all selects every row", async () => {
    const { onSelectionChange } = selectable(new Set());
    await userEvent.click(screen.getByRole("checkbox", { name: "Select all rows" }));
    expect(onSelectionChange).toHaveBeenCalledWith(new Set(["t1", "t2"]));
  });

  it("select-all clears when already fully selected", async () => {
    const { onSelectionChange } = selectable(new Set(["t1", "t2"]));
    await userEvent.click(screen.getByRole("checkbox", { name: "Select all rows" }));
    expect(onSelectionChange).toHaveBeenCalledWith(new Set());
  });

  it("renders no checkbox column when the table is not selectable", () => {
    render(
      <Table>
        <TableBody><TableRow rowId="t1"><TableCell>a</TableCell></TableRow></TableBody>
      </Table>,
    );
    expect(screen.queryByRole("checkbox")).toBeNull();
  });

  it("finds rows through a TableBody wrapped in a Fragment", async () => {
    const onSelectionChange = vi.fn();
    render(
      <Table selectable selected={new Set()} onSelectionChange={onSelectionChange}>
        <TableHead>
          <TableRow>
            <TableHeaderCell>Date</TableHeaderCell>
          </TableRow>
        </TableHead>
        <>
          <TableBody>
            <TableRow rowId="t1" selectLabel="Select 2026-08-05 Acme"><TableCell>a</TableCell></TableRow>
            <TableRow rowId="t2" selectLabel="Select 2026-08-06 Globex"><TableCell>b</TableCell></TableRow>
          </TableBody>
        </>
      </Table>,
    );
    await userEvent.click(screen.getByRole("checkbox", { name: "Select all rows" }));
    expect(onSelectionChange).toHaveBeenCalledWith(new Set(["t1", "t2"]));
  });

  it("keeps select-all unchecked and non-indeterminate when the body has no rows, and does not throw on click", async () => {
    const onSelectionChange = vi.fn();
    render(
      <Table selectable selected={new Set()} onSelectionChange={onSelectionChange}>
        <TableHead>
          <TableRow>
            <TableHeaderCell>Date</TableHeaderCell>
          </TableRow>
        </TableHead>
        <TableBody>{null}</TableBody>
      </Table>,
    );
    const all = screen.getByRole("checkbox", { name: "Select all rows" }) as HTMLInputElement;
    expect(all.checked).toBe(false);
    expect(all.indeterminate).toBe(false);
    await expect(userEvent.click(all)).resolves.not.toThrow();
    expect(onSelectionChange).toHaveBeenCalledWith(new Set());
  });

  it("select-all preserves a selection outside the currently rendered rows (e.g. another page)", async () => {
    const onSelectionChange = vi.fn();
    render(
      <Table selectable selected={new Set(["off-page"])} onSelectionChange={onSelectionChange}>
        <TableHead>
          <TableRow>
            <TableHeaderCell>Date</TableHeaderCell>
          </TableRow>
        </TableHead>
        <TableBody>
          <TableRow rowId="t1" selectLabel="Select 2026-08-05 Acme"><TableCell>a</TableCell></TableRow>
          <TableRow rowId="t2" selectLabel="Select 2026-08-06 Globex"><TableCell>b</TableCell></TableRow>
        </TableBody>
      </Table>,
    );
    await userEvent.click(screen.getByRole("checkbox", { name: "Select all rows" }));
    expect(onSelectionChange).toHaveBeenCalledWith(new Set(["off-page", "t1", "t2"]));
  });

  it("unselect-all preserves a selection outside the currently rendered rows (e.g. another page)", async () => {
    const onSelectionChange = vi.fn();
    render(
      <Table selectable selected={new Set(["off-page", "t1", "t2"])} onSelectionChange={onSelectionChange}>
        <TableHead>
          <TableRow>
            <TableHeaderCell>Date</TableHeaderCell>
          </TableRow>
        </TableHead>
        <TableBody>
          <TableRow rowId="t1" selectLabel="Select 2026-08-05 Acme"><TableCell>a</TableCell></TableRow>
          <TableRow rowId="t2" selectLabel="Select 2026-08-06 Globex"><TableCell>b</TableCell></TableRow>
        </TableBody>
      </Table>,
    );
    await userEvent.click(screen.getByRole("checkbox", { name: "Select all rows" }));
    expect(onSelectionChange).toHaveBeenCalledWith(new Set(["off-page"]));
  });

  it("finds rows through a Fragment inside TableBody's own children", async () => {
    const onSelectionChange = vi.fn();
    render(
      <Table selectable selected={new Set()} onSelectionChange={onSelectionChange}>
        <TableHead>
          <TableRow>
            <TableHeaderCell>Date</TableHeaderCell>
          </TableRow>
        </TableHead>
        <TableBody>
          <>
            <TableRow rowId="t1" selectLabel="Select 2026-08-05 Acme"><TableCell>a</TableCell></TableRow>
            <TableRow rowId="t2" selectLabel="Select 2026-08-06 Globex"><TableCell>b</TableCell></TableRow>
          </>
        </TableBody>
      </Table>,
    );
    await userEvent.click(screen.getByRole("checkbox", { name: "Select all rows" }));
    expect(onSelectionChange).toHaveBeenCalledWith(new Set(["t1", "t2"]));
  });

  it("warns when selectable but a row in TableBody has no rowId", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    render(
      <Table selectable selected={new Set()} onSelectionChange={() => {}}>
        <TableHead><TableRow><TableHeaderCell>Date</TableHeaderCell></TableRow></TableHead>
        <TableBody>
          <TableRow rowId="t1"><TableCell>a</TableCell></TableRow>
          <TableRow><TableCell>b</TableCell></TableRow>
        </TableBody>
      </Table>,
    );
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("no `rowId`"));
    warn.mockRestore();
  });

  it("warns once, and not about a row with a spanning cell or an empty body (D181)", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const table = (rows: ReactNode) => (
      <Table selectable selected={new Set()} onSelectionChange={() => {}}>
        <TableHead><TableRow><TableHeaderCell>Date</TableHeaderCell><TableHeaderCell>Amount</TableHeaderCell></TableRow></TableHead>
        <TableBody>{rows}</TableBody>
      </Table>
    );
    const { rerender } = render(table(null));
    rerender(table(<TableRow><TableCell colSpan={3}>No payments match.</TableCell></TableRow>));
    expect(warn).not.toHaveBeenCalled();
    const nameless = <TableRow><TableCell>a</TableCell><TableCell>1</TableCell></TableRow>;
    rerender(table(nameless));
    rerender(table(nameless));
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });
});

/** D181: a row counts because it mounted, not because Table could read a prop
 * called rowId off an element. */
describe("Rows register themselves (D181)", () => {
  const Deal = memo(function Deal({ id }: { id: string }) {
    return <TableRow rowId={id}><TableCell>{id}</TableCell></TableRow>;
  });
  const head = <TableHead><TableRow><TableHeaderCell>Deal</TableHeaderCell></TableRow></TableHead>;
  const all = () => screen.getByRole("checkbox", { name: "Select all rows" }) as HTMLInputElement;

  it("selects rows of a component that takes its id under another name", async () => {
    const onSelectionChange = vi.fn();
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    render(
      <Table selectable selected={new Set(["a"])} onSelectionChange={onSelectionChange}>
        {head}
        <TableBody><Deal id="a" /><Deal id="b" /></TableBody>
      </Table>,
    );
    expect(all().indeterminate).toBe(true);
    await userEvent.click(all());
    expect(onSelectionChange).toHaveBeenCalledWith(new Set(["a", "b"]));
    expect(screen.getByRole("checkbox", { name: "Select row 2" })).toBeTruthy();
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });

  it("finds rows in a TableBody wrapped in a component", async () => {
    const onSelectionChange = vi.fn();
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const Body = () => <TableBody><Deal id="a" /><Deal id="b" /></TableBody>;
    render(<Table selectable selected={new Set()} onSelectionChange={onSelectionChange}>{head}<Body /></Table>);
    await userEvent.click(all());
    expect(onSelectionChange).toHaveBeenCalledWith(new Set(["a", "b"]));
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });

  it("follows rows that come and go without Table rendering", () => {
    let setIds: (ids: string[]) => void = () => {};
    const Rows = () => {
      const [ids, set] = useState(["a", "b"]);
      setIds = set;
      return ids.map((id) => <Deal key={id} id={id} />);
    };
    render(<Table selectable selected={new Set(["a"])} onSelectionChange={vi.fn()}>{head}<TableBody><Rows /></TableBody></Table>);
    expect(all().indeterminate).toBe(true);
    act(() => setIds(["a"]));
    expect(all().checked).toBe(true);
    act(() => setIds(["c", "a"]));
    expect(all().indeterminate).toBe(true);
    // The position is the page's order, not the order rows mounted in.
    expect(screen.getByRole("checkbox", { name: "Select row 1" }).closest("tr")!.dataset.rowId).toBe("c");
    expect(screen.getByRole("checkbox", { name: "Select row 2" }).closest("tr")!.dataset.rowId).toBe("a");
  });

  it("follows a reorder when Table renders", () => {
    const table = (ids: string[]) => (
      <Table selectable selected={new Set()} onSelectionChange={vi.fn()}>{head}<TableBody>{ids.map((id) => <Deal key={id} id={id} />)}</TableBody></Table>
    );
    const { rerender } = render(table(["a", "b", "c"]));
    rerender(table(["c", "a", "b"]));
    const order = [1, 2, 3].map((n) => screen.getByRole("checkbox", { name: `Select row ${n}` }).closest("tr")!.dataset.rowId);
    expect(order).toEqual(["c", "a", "b"]);
  });

  it("counts rows once a table becomes selectable", () => {
    const table = (selectable: boolean) => (
      <Table selectable={selectable} selected={new Set(["a", "b"])} onSelectionChange={vi.fn()}>{head}<TableBody><Deal id="a" /><Deal id="b" /></TableBody></Table>
    );
    const { rerender } = render(table(false));
    rerender(table(true));
    expect(all().checked).toBe(true);
  });

  it("keeps select-all's state in Strict Mode", () => {
    render(
      <StrictMode>
        <Table selectable selected={new Set(["a", "b"])} onSelectionChange={vi.fn()}>{head}<TableBody><Deal id="a" /><Deal id="b" /></TableBody></Table>
      </StrictMode>,
    );
    expect(all().checked).toBe(true);
    expect(screen.getByRole("checkbox", { name: "Select row 2" })).toBeTruthy();
  });

  it("renders the names and select-all on a server, for rows Table can read", () => {
    const html = renderToString(
      <Table selectable selected={new Set(["a", "b"])} onSelectionChange={vi.fn()}>
        {head}
        <TableBody><TableRow rowId="a"><TableCell>1</TableCell></TableRow><TableRow rowId="b"><TableCell>2</TableCell></TableRow></TableBody>
      </Table>,
    );
    document.body.innerHTML = html;
    expect(all().hasAttribute("checked")).toBe(true);
    expect(screen.getByRole("checkbox", { name: "Select row 2" })).toBeTruthy();
    document.body.innerHTML = "";
  });

  it("does not count a nested table's rows", async () => {
    const onSelectionChange = vi.fn();
    render(
      <Table selectable selected={new Set()} onSelectionChange={onSelectionChange}>
        {head}
        <TableBody>
          <TableRow rowId="a" selectLabel="Outer a">
            <TableCell>
              <Table><TableBody><TableRow rowId="inner"><TableCell>x</TableCell></TableRow></TableBody></Table>
            </TableCell>
          </TableRow>
        </TableBody>
      </Table>,
    );
    await userEvent.click(all());
    expect(onSelectionChange).toHaveBeenCalledWith(new Set(["a"]));
  });
});

describe("Table selection names (D128)", () => {
  function names(props: { selectAllLabel?: string; selectRowLabel?: string } = {}, rows?: ReactNode) {
    return render(
      <Table selectable selected={new Set()} onSelectionChange={vi.fn()} {...props}>
        <TableHead><TableRow><TableHeaderCell>Payee</TableHeaderCell><TableHeaderCell>Amount</TableHeaderCell></TableRow></TableHead>
        <TableBody>
          {rows ?? (
            <>
              <TableRow rowId="8f3a2c91"><TableCell>Acme</TableCell><TableCell>10</TableCell></TableRow>
              <TableRow rowId="b71e04d2"><TableCell>Globex</TableCell><TableCell>20</TableCell></TableRow>
            </>
          )}
        </TableBody>
      </Table>,
    );
  }

  it("names the select-all checkbox from selectAllLabel", () => {
    names({ selectAllLabel: "Alle Zeilen auswählen" });
    expect(screen.getByRole("checkbox", { name: "Alle Zeilen auswählen" })).toBeTruthy();
  });

  it("names a row without a row header by its position, not its rowId", () => {
    names();
    expect(screen.getByRole("checkbox", { name: "Select row 1" })).toBeTruthy();
    expect(screen.getByRole("checkbox", { name: "Select row 2" })).toBeTruthy();
    expect(screen.queryByRole("checkbox", { name: /8f3a2c91/ })).toBeNull();
  });

  it("starts each row's name with selectRowLabel", () => {
    names({ selectRowLabel: "Zeile auswählen" });
    expect(screen.getByRole("checkbox", { name: "Zeile auswählen 2" })).toBeTruthy();
  });

  it("names a row by its row header, live", () => {
    const { rerender } = names(
      { selectRowLabel: "Zeile auswählen" },
      <TableRow rowId="8f3a2c91"><TableCell rowHeader>Acme</TableCell><TableCell>10</TableCell></TableRow>,
    );
    const box = screen.getByRole("checkbox", { name: "Zeile auswählen Acme" });
    const header = screen.getByRole("rowheader", { name: "Acme" });
    expect(box.getAttribute("aria-labelledby")).toBe(`${box.id} ${header.id}`);
    rerender(
      <Table selectable selected={new Set()} onSelectionChange={vi.fn()} selectRowLabel="Zeile auswählen">
        <TableHead><TableRow><TableHeaderCell>Payee</TableHeaderCell><TableHeaderCell>Amount</TableHeaderCell></TableRow></TableHead>
        <TableBody>
          <TableRow rowId="8f3a2c91"><TableCell rowHeader>Acme Corp</TableCell><TableCell>10</TableCell></TableRow>
        </TableBody>
      </Table>,
    );
    expect(screen.getByRole("checkbox", { name: "Zeile auswählen Acme Corp" })).toBe(box);
  });

  it("keeps a row header's own id", () => {
    names({}, <TableRow rowId="r1"><TableCell rowHeader id="acme">Acme</TableCell><TableCell>10</TableCell></TableRow>);
    expect(screen.getByRole("checkbox", { name: "Select row Acme" }).getAttribute("aria-labelledby")).toMatch(/ acme$/);
  });

  it("lets selectLabel win over both", () => {
    names({}, <TableRow rowId="r1" selectLabel="Pick Acme"><TableCell rowHeader>Acme</TableCell><TableCell>10</TableCell></TableRow>);
    const box = screen.getByRole("checkbox", { name: "Pick Acme" });
    expect(box.hasAttribute("aria-labelledby")).toBe(false);
  });

  it("gives a row header no generated id outside a selectable table", () => {
    render(
      <Table>
        <TableBody><TableRow rowId="r1"><TableCell rowHeader>Acme</TableCell></TableRow></TableBody>
      </Table>,
    );
    expect(screen.getByRole("rowheader").hasAttribute("id")).toBe(false);
  });
});
