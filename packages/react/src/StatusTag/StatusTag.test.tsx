import { describe, it, expect } from "vitest";
import { createRef } from "react";
import { render, screen } from "@testing-library/react";
import { StatusTag } from "./StatusTag.js";

const STATUSES = ["neutral", "success", "warning", "danger"] as const;
const root = (c: HTMLElement) => c.firstElementChild as HTMLElement;

describe("StatusTag (D173)", () => {
  it.each(STATUSES)("status=%s: its shape, its hook and its word", (status) => {
    const { container } = render(<StatusTag status={status}>Passed</StatusTag>);
    const tag = root(container);
    expect(tag.tagName).toBe("SPAN");
    expect(tag).toHaveAttribute("data-psi-status-tag", "");
    expect(tag).toHaveAttribute("data-status", status);
    expect(tag.querySelector("svg")).toHaveAttribute("data-status", status);
    expect(tag).toHaveTextContent(/^Passed$/);
  });

  it("is tinted, at the density's size and has a shape by default (D196)", () => {
    const { container } = render(<StatusTag status="success">Passed</StatusTag>);
    const tag = root(container);
    expect(tag).toHaveAttribute("data-subtle", "");
    expect(tag).toHaveAttribute("data-glyph", "");
    expect(tag).not.toHaveAttribute("data-struck");
    expect(tag.className).toContain("successSubtle");
    expect(tag.className).toContain("sizeDefault");
    expect(tag.querySelector("svg")).toHaveAttribute("width", "12");
  });

  it("subtle={false} is the solid fill", () => {
    const { container } = render(<StatusTag status="danger" subtle={false}>Refused</StatusTag>);
    expect(root(container)).not.toHaveAttribute("data-subtle");
    expect(root(container).className).not.toContain("dangerSubtle");
    expect(root(container).className).toContain("danger");
  });

  it("an explicit size wins over the density (D196)", () => {
    const { container } = render(<StatusTag status="success" size={24}>Passed</StatusTag>);
    expect(root(container).className).toContain("size24");
    expect(root(container).className).not.toContain("sizeDefault");
  });

  it("size={20} is the dense tag, with a 10px shape", () => {
    const { container } = render(<StatusTag status="warning" size={20}>Under watch</StatusTag>);
    expect(root(container).className).toContain("size20");
    expect(container.querySelector("svg")).toHaveAttribute("width", "10");
  });

  it("glyph={false} renders no shape and no hook", () => {
    const { container } = render(<StatusTag status="success" glyph={false}>Passed</StatusTag>);
    expect(container.querySelector("svg")).toBeNull();
    expect(root(container)).not.toHaveAttribute("data-glyph");
  });

  it("reads as its label alone: the shape is hidden and no word is added", () => {
    const { container } = render(<StatusTag status="danger">Refused</StatusTag>);
    expect(container.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
    expect(container.querySelector(".psi-sr-only")).toBeNull();
  });

  it("statusLabel puts a hidden word before the label, null leaves it out", () => {
    const { container, rerender } = render(<StatusTag status="danger" statusLabel="Failed:">Refused</StatusTag>);
    expect(container.querySelector(".psi-sr-only")).toHaveTextContent("Failed:");
    expect(screen.getByText("Refused")).not.toHaveTextContent("Failed:");
    rerender(<StatusTag status="danger" statusLabel={null}>Refused</StatusTag>);
    expect(container.querySelector(".psi-sr-only")).toBeNull();
  });

  it("struck strikes the label and says so, before the status word", () => {
    const { container, rerender } = render(<StatusTag status="success" struck statusLabel="Status:">Passed</StatusTag>);
    expect(root(container)).toHaveAttribute("data-struck", "");
    expect(screen.getByText("Passed")).toHaveClass("psi-struck");
    expect([...container.querySelectorAll(".psi-sr-only")].map((n) => n.textContent)).toEqual(["No longer current:", "Status:"]);
    rerender(<StatusTag status="success" struck struckLabel={null}>Passed</StatusTag>);
    expect(container.querySelector(".psi-sr-only")).toBeNull();
    expect(screen.getByText("Passed")).toHaveClass("psi-struck");
  });

  it("passes the rest to the span, and keeps its own hooks", () => {
    const ref = createRef<HTMLSpanElement>();
    const { container } = render(
      <StatusTag ref={ref} status="success" className="mine" title="Checked today" data-status="forged">Passed</StatusTag>,
    );
    expect(ref.current).toBe(root(container));
    expect(root(container)).toHaveClass("mine");
    expect(root(container)).toHaveAttribute("title", "Checked today");
    expect(root(container)).toHaveAttribute("data-status", "success");
  });
});
