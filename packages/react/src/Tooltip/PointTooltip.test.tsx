import { describe, it, expect, vi, afterEach } from "vitest";
import { render, fireEvent } from "@testing-library/react";
import { PointTooltip, pointTooltipCentre } from "./PointTooltip.js";

const bubble = (c: HTMLElement) => c.querySelector<HTMLElement>("[data-placement]");
const region = (c: HTMLElement) => c.querySelector<HTMLElement>("[aria-live]")!;

afterEach(() => vi.restoreAllMocks());

describe("pointTooltipCentre (D165)", () => {
  it("centres on x when the bubble fits", () => {
    expect(pointTooltipCentre(150, 100, 300)).toBe(150);
  });
  it("stops at the left edge", () => {
    expect(pointTooltipCentre(10, 100, 300)).toBe(50);
  });
  it("stops at the right edge", () => {
    expect(pointTooltipCentre(290, 100, 300)).toBe(250);
  });
  it("starts at the left edge when wider than the container", () => {
    expect(pointTooltipCentre(150, 400, 300)).toBe(200);
  });
});

describe("PointTooltip (D165)", () => {
  it("closed: no bubble, and an empty live region already mounted", () => {
    const { container } = render(<PointTooltip open={false} x={10} y={20}>12 Mar</PointTooltip>);
    expect(bubble(container)).toBeNull();
    expect(region(container)).toHaveAttribute("aria-live", "polite");
    expect(region(container)).toHaveAttribute("aria-atomic", "true");
    expect(region(container)).toHaveClass("psi-sr-only");
    expect(region(container)).toBeEmptyDOMElement();
  });

  it("open: an aria-hidden bubble at the point, above it by default", () => {
    const { container } = render(<PointTooltip open x={120} y={40}>12 Mar</PointTooltip>);
    const b = bubble(container)!;
    expect(b).toHaveAttribute("aria-hidden", "true");
    expect(b).toHaveAttribute("data-placement", "top");
    expect(b.style.left).toBe("120px");
    expect(b.style.top).toBe("40px");
    expect(b).toHaveTextContent("12 Mar");
    expect(b).not.toHaveAttribute("role");
  });

  it("carries placement and className", () => {
    const { container } = render(<PointTooltip open x={0} y={0} placement="bottom" className="mine">x</PointTooltip>);
    expect(bubble(container)).toHaveAttribute("data-placement", "bottom");
    expect(bubble(container)).toHaveClass("mine");
  });

  it("announce fills the region; a new one replaces it; the same one changes nothing", () => {
    const { container, rerender } = render(<PointTooltip open x={0} y={0} announce="12 Mar, €84">x</PointTooltip>);
    expect(region(container)).toHaveTextContent(/^12 Mar, €84$/);
    rerender(<PointTooltip open x={0} y={0} announce="13 Mar, €20">x</PointTooltip>);
    expect(region(container)).toHaveTextContent(/^13 Mar, €20$/);
    const node = region(container).firstChild;
    rerender(<PointTooltip open x={5} y={0} announce="13 Mar, €20">x</PointTooltip>);
    expect(region(container).firstChild).toBe(node);
  });

  it("Escape calls onDismiss only while open", () => {
    const onDismiss = vi.fn();
    const { rerender } = render(<PointTooltip open={false} x={0} y={0} onDismiss={onDismiss}>x</PointTooltip>);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(onDismiss).not.toHaveBeenCalled();
    rerender(<PointTooltip open x={0} y={0} onDismiss={onDismiss}>x</PointTooltip>);
    fireEvent.keyDown(document, { key: "Enter" });
    expect(onDismiss).not.toHaveBeenCalled();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it("removes the Escape listener on close and on unmount", () => {
    const remove = vi.spyOn(document, "removeEventListener");
    const keydownRemovals = () => remove.mock.calls.filter(([type]) => type === "keydown").length;
    const onDismiss = vi.fn();
    const { rerender, unmount } = render(<PointTooltip open x={0} y={0} onDismiss={onDismiss}>x</PointTooltip>);
    rerender(<PointTooltip open={false} x={0} y={0} onDismiss={onDismiss}>x</PointTooltip>);
    expect(keydownRemovals()).toBe(1);
    rerender(<PointTooltip open x={0} y={0} onDismiss={onDismiss}>x</PointTooltip>);
    unmount();
    expect(keydownRemovals()).toBe(2);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(onDismiss).not.toHaveBeenCalled();
  });

  it("clamps sideways inside its positioned ancestor, measured after layout", () => {
    vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(100);
    vi.spyOn(HTMLElement.prototype, "offsetParent", "get").mockImplementation(function (this: HTMLElement) {
      return this.parentElement;
    });
    vi.spyOn(Element.prototype, "clientWidth", "get").mockReturnValue(300);
    const { container, rerender } = render(<div><PointTooltip open x={10} y={0}>x</PointTooltip></div>);
    expect(bubble(container)!.style.left).toBe("50px");
    rerender(<div><PointTooltip open x={290} y={0}>x</PointTooltip></div>);
    expect(bubble(container)!.style.left).toBe("250px");
    rerender(<div><PointTooltip open x={150} y={0}>x</PointTooltip></div>);
    expect(bubble(container)!.style.left).toBe("150px");
  });
});
