import { describe, it, expect } from "vitest";
import { createRef } from "react";
import { render, screen } from "@testing-library/react";
import { Table } from "./Table.js";
import { TableBody } from "./TableBody.js";
import { TableRow } from "./TableRow.js";
import { TableCell } from "./TableCell.js";
import { TableCaption } from "./TableCaption.js";
import { Count } from "../Count/Count.js";

describe("TableCaption (D85)", () => {
  it("renders a <caption> as the table's first child, with a detail line", () => {
    render(
      <Table data-testid="table">
        <TableCaption detail="Rows 51–100 of more than 100,000">Applications</TableCaption>
        <TableBody>
          <TableRow>
            <TableCell>APP-1042</TableCell>
          </TableRow>
        </TableBody>
      </Table>,
    );
    const table = screen.getByTestId("table");
    const caption = table.firstElementChild!;
    expect(caption.tagName).toBe("CAPTION");
    expect(caption).toHaveTextContent("Applications");
    expect(caption).toHaveTextContent("Rows 51–100 of more than 100,000");
    expect(screen.getByRole("table", { name: /Applications/ })).toBe(table);
  });

  it("can take focus through a ref, for a page change to announce the range", () => {
    const ref = createRef<HTMLTableCaptionElement>();
    render(
      <Table>
        <TableCaption ref={ref} tabIndex={-1} data-testid="caption">
          Applications
        </TableCaption>
        <TableBody>
          <TableRow>
            <TableCell>x</TableCell>
          </TableRow>
        </TableBody>
      </Table>,
    );
    expect(ref.current?.tagName).toBe("CAPTION");
    ref.current!.focus();
    expect(screen.getByTestId("caption")).toHaveFocus();
  });

  it("merges className and passes attributes through", () => {
    render(
      <Table>
        <TableCaption className="mine" id="cap" data-testid="caption">
          Applications
        </TableCaption>
        <TableBody>
          <TableRow>
            <TableCell>x</TableCell>
          </TableRow>
        </TableBody>
      </Table>,
    );
    const caption = screen.getByTestId("caption");
    expect(caption).toHaveAttribute("id", "cap");
    expect(caption.className.split(" ")).toContain("mine");
    expect(caption.className.split(" ").length).toBeGreaterThan(1);
  });

  it("adds nothing without sticky", () => {
    render(<Table><TableCaption data-testid="caption">Applications</TableCaption></Table>);
    expect(screen.getByTestId("caption").childElementCount).toBe(0);
  });

  it("with sticky holds the name and the detail in one box, and still names the table (D200)", () => {
    render(
      <Table>
        <TableCaption sticky detail="Rows 1–50" data-testid="caption">Applications</TableCaption>
      </Table>,
    );
    const caption = screen.getByTestId("caption");
    expect(caption.childElementCount).toBe(1);
    expect(caption.firstElementChild!.textContent).toBe("Applications Rows 1–50");
    expect(caption.hasAttribute("sticky")).toBe(false);
    expect(screen.getByRole("table", { name: /Applications/ })).toBeTruthy();
  });
});

describe("TableCaption count (D204)", () => {
  it("joins the table's name, between the name and the detail", () => {
    render(
      <Table>
        <TableCaption count={<Count value={238} />} detail="Newest first">Cards</TableCaption>
        <TableBody><TableRow><TableCell>1</TableCell></TableRow></TableBody>
      </Table>,
    );
    expect(screen.getByRole("table", { name: /^Cards 238 ?Newest first$/ })).toBeInTheDocument();
  });

  it("without one the caption is unchanged", () => {
    render(
      <Table>
        <TableCaption>Cards</TableCaption>
        <TableBody><TableRow><TableCell>1</TableCell></TableRow></TableBody>
      </Table>,
    );
    expect(document.querySelector("caption")!.innerHTML).toBe("Cards");
  });

  it("puts a space before the detail line and marks it (D212)", () => {
    const { container, rerender } = render(<Table><TableCaption detail="Rows 1-2">Devices</TableCaption><TableBody>{[]}</TableBody></Table>);
    const caption = container.querySelector("caption")!;
    expect(caption.textContent).toBe("Devices Rows 1-2");
    expect(caption.firstChild!.textContent).toBe("Devices");
    expect(caption.querySelector("[data-psi-table-caption-detail]")!.textContent).toBe("Rows 1-2");
    rerender(<Table><TableCaption count={<Count value={2} />} detail="Rows 1-2" sticky>Devices</TableCaption><TableBody>{[]}</TableBody></Table>);
    expect(caption.textContent).toBe("Devices 2 Rows 1-2");
    expect(screen.getByRole("table", { name: "Devices 2 Rows 1-2" })).toBeInTheDocument();
    for (const none of [undefined, null, false, ""]) {
      rerender(<Table><TableCaption detail={none}>Devices</TableCaption><TableBody>{[]}</TableBody></Table>);
      expect(caption.innerHTML).toBe("Devices");
    }
  });
});
