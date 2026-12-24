import { createRef } from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Divider } from "./Divider.js";

describe("Divider (D206)", () => {
  it("is a horizontal separator", () => {
    const ref = createRef<HTMLHRElement>();
    render(<Divider ref={ref} className="mine" id="line" />);
    const line = screen.getByRole("separator");
    expect(line.tagName).toBe("HR");
    expect(line).toBe(ref.current);
    expect(line).toHaveClass("mine");
    expect(line).toHaveAttribute("id", "line");
    expect(line).not.toHaveAttribute("aria-orientation");
  });

  it("says when it is vertical", () => {
    render(<Divider orientation="vertical" />);
    expect(screen.getByRole("separator")).toHaveAttribute("aria-orientation", "vertical");
  });

  it("decorative leaves the accessibility tree", () => {
    const { container } = render(<Divider decorative orientation="vertical" />);
    expect(screen.queryByRole("separator")).toBeNull();
    expect(container.firstElementChild).toHaveAttribute("role", "none");
    expect(container.firstElementChild).not.toHaveAttribute("aria-orientation");
  });
});
