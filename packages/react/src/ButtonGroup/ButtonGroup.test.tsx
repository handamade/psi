import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Button } from "../Button/Button.js";
import { ButtonGroup } from "./ButtonGroup.js";

afterEach(() => vi.restoreAllMocks());

describe("ButtonGroup (D206)", () => {
  it("is a named group around its buttons, which stay as they are", () => {
    render(
      <ButtonGroup aria-label="Invoice" className="mine" id="g">
        <Button>Copy</Button>
        <Button variant="accent" size={40}>Send</Button>
      </ButtonGroup>,
    );
    const group = screen.getByRole("group", { name: "Invoice" });
    expect(group).toHaveClass("mine");
    expect(group).toHaveAttribute("id", "g");
    expect([...group.children]).toEqual(screen.getAllByRole("button"));
  });

  it("fill is a class, not an attribute", () => {
    render(<ButtonGroup aria-label="Invoice" fill><Button>Copy</Button></ButtonGroup>);
    expect(screen.getByRole("group").className).toMatch(/fill/);
    expect(screen.getByRole("group")).not.toHaveAttribute("fill");
  });

  it("warns once in development when it has no name", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { rerender } = render(<ButtonGroup><Button>Copy</Button></ButtonGroup>);
    rerender(<ButtonGroup><Button>Copy it</Button></ButtonGroup>);
    expect(warn.mock.calls).toEqual([[expect.stringMatching(/^ButtonGroup: no accessible name/)]]);
    warn.mockClear();
    render(<ButtonGroup aria-labelledby="x"><Button>Copy</Button></ButtonGroup>);
    expect(warn).not.toHaveBeenCalled();
  });
});
