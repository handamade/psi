import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import type { ReactElement } from "react";
import { PsiProvider } from "../PsiProvider/PsiProvider.js";
import { StatusTag } from "../StatusTag/StatusTag.js";
import { Table } from "./Table.js";
import { TableBody } from "./TableBody.js";
import { TableCell } from "./TableCell.js";
import { TableRow } from "./TableRow.js";

const inTable = (cell: ReactElement, selectable = false) => (
  <Table selectable={selectable} onSelectionChange={() => {}}><TableBody><TableRow rowId="a">{cell}</TableRow></TableBody></Table>
);
const cellOf = (container: HTMLElement) => container.querySelector<HTMLElement>("[data-psi-table-cell]")!;

describe("TableCell struck (D212)", () => {
  it("strikes the cell and starts it with the hidden word", () => {
    const { container } = render(inTable(<TableCell struck className="mine">Passed</TableCell>));
    const cell = cellOf(container);
    expect(cell).toHaveClass("psi-struck", "mine");
    expect(cell).toHaveAttribute("data-struck", "");
    expect(cell.firstElementChild).toHaveClass("psi-sr-only");
    expect(cell.textContent).toBe("No longer current:Passed");
  });

  it("has none of it without the prop", () => {
    const { container } = render(inTable(<TableCell>Passed</TableCell>));
    const cell = cellOf(container);
    expect(cell).not.toHaveClass("psi-struck");
    expect(cell).not.toHaveAttribute("data-struck");
    expect(cell.innerHTML).toBe("Passed");
  });

  it("struckLabel replaces the word, and null drops it", () => {
    const { container, rerender } = render(inTable(<TableCell struck struckLabel="Withdrawn:">1</TableCell>));
    expect(cellOf(container).textContent).toBe("Withdrawn:1");
    rerender(inTable(<TableCell struck struckLabel={null}>1</TableCell>));
    expect(cellOf(container).textContent).toBe("1");
    expect(cellOf(container)).toHaveClass("psi-struck");
  });

  it("takes the provider's word", () => {
    const { container } = render(<PsiProvider words={{ struck: "Nicht mehr aktuell:" }}>{inTable(<TableCell struck>1</TableCell>)}</PsiProvider>);
    expect(cellOf(container).textContent).toBe("Nicht mehr aktuell:1");
  });

  it("goes with numeric, tone, wrap, bar and flash", () => {
    const { container, rerender } = render(inTable(<TableCell struck numeric tone="down" wrap="anywhere" bar={0.5} flash={1}>1.08</TableCell>));
    const cell = cellOf(container);
    expect(cell).toHaveAttribute("data-numeric");
    expect(cell).toHaveAttribute("data-tone", "down");
    expect(cell).toHaveAttribute("data-wrap", "anywhere");
    expect(cell).toHaveAttribute("data-bar", "start");
    expect(cell).toHaveAttribute("data-struck");
    // Struck or not, what is in the cell stays the same element.
    rerender(inTable(<TableCell><input aria-label="Note" /></TableCell>));
    const input = screen.getByRole("textbox");
    rerender(inTable(<TableCell struck flash={2}><input aria-label="Note" /></TableCell>));
    expect(screen.getByRole("textbox")).toBe(input);
  });

  it("strikes a row header, which still names its row's checkbox", () => {
    render(inTable(<TableCell rowHeader struck>Acme</TableCell>, true));
    const header = screen.getByRole("rowheader");
    expect(header).toHaveClass("psi-struck");
    expect(screen.getByRole("checkbox", { name: /^Select row No longer current: ?Acme$/ })).toBeInTheDocument();
  });

  it("leaves a StatusTag in it to the stylesheet: the word is there once", () => {
    const { container } = render(inTable(<TableCell struck><StatusTag status="danger">Failed</StatusTag></TableCell>));
    expect(cellOf(container).textContent).toBe("No longer current:Failed");
    expect(container.querySelector("[data-psi-status-tag]")).not.toHaveAttribute("data-struck");
  });
});
