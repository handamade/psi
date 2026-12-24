import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Table, TableBody, TableCaption, TableCell, TableContainer, TableHead, TableHeaderCell, TableRow } from "../index.js";

/** Every id in the page, and the ones used twice (D194). */
const doubled = (root: HTMLElement) => {
  const ids = [...root.querySelectorAll("[id]")].map((el) => el.id);
  return ids.filter((id, i) => ids.indexOf(id) !== i);
};

const inner = (
  <Table size={24}>
    <TableCaption>Legs</TableCaption>
    <TableHead><TableRow><TableHeaderCell>Leg</TableHeaderCell></TableRow></TableHead>
    <TableBody>
      <TableRow><TableCell rowHeader>Near</TableCell></TableRow>
      <TableRow><TableCell rowHeader>Far</TableCell></TableRow>
    </TableBody>
  </Table>
);

describe("a table nested in a cell (D194)", () => {
  it("does not take the outer row's header id, and the outer checkbox keeps its name", () => {
    const { container, getByRole } = render(
      <Table selectable selected={new Set()} onSelectionChange={() => {}}>
        <TableHead><TableRow><TableHeaderCell>Trade</TableHeaderCell><TableHeaderCell>Legs</TableHeaderCell></TableRow></TableHead>
        <TableBody>
          <TableRow rowId="a"><TableCell rowHeader>Swap 1</TableCell><TableCell>{inner}</TableCell></TableRow>
        </TableBody>
      </Table>,
    );
    expect(doubled(container)).toEqual([]);
    expect(getByRole("checkbox", { name: "Select row Swap 1" })).toBeTruthy();
  });

  it("does not take the outer container's caption id or rename the region", () => {
    const { container, getByRole } = render(
      <TableContainer>
        <Table>
          <TableCaption>Trades</TableCaption>
          <TableBody><TableRow><TableCell>{inner}</TableCell></TableRow></TableBody>
        </Table>
      </TableContainer>,
    );
    expect(doubled(container)).toEqual([]);
    expect(getByRole("region", { name: "Trades" })).toBeTruthy();
  });

  it("does not take the outer container's id for a sticky caption (D200)", () => {
    const { container } = render(
      <TableContainer>
        <Table>
          <TableCaption>Trades</TableCaption>
          <TableBody><TableRow><TableCell><Table><TableCaption sticky>Legs</TableCaption><TableBody><TableRow><TableCell>x</TableCell></TableRow></TableBody></Table></TableCell></TableRow></TableBody>
        </Table>
      </TableContainer>,
    );
    expect(doubled(container)).toEqual([]);
  });
});
