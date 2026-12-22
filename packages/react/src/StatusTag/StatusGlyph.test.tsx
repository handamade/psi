import { describe, it, expect } from "vitest";
import { render } from "@testing-library/react";
import { StatusGlyph } from "./StatusGlyph.js";

const STATUSES = ["neutral", "success", "warning", "danger"] as const;

describe("StatusGlyph (D173)", () => {
  it("draws a different shape for each status, with colour stripped", () => {
    const drawn = STATUSES.map((status) => {
      const { container, unmount } = render(<StatusGlyph status={status} />);
      const html = container.querySelector("svg")!.innerHTML;
      unmount();
      return html;
    });
    expect(new Set(drawn).size).toBe(4);
    for (const html of drawn) expect(html).not.toMatch(/#|rgb|oklch|var\(/);
  });

  it.each(["success", "warning", "danger"] as const)("%s cuts its mark out of the shape", (status) => {
    const { container } = render(<StatusGlyph status={status} />);
    const path = container.querySelector("path")!;
    expect(container.querySelectorAll("svg > *")).toHaveLength(1);
    expect(path).toHaveAttribute("fill-rule", "evenodd");
    // The outline and at least one hole: two closed subpaths or more.
    expect(path.getAttribute("d")!.match(/z/gi)!.length).toBeGreaterThanOrEqual(2);
  });

  it("is 12px, takes a size, and is hidden from assistive technology", () => {
    const { container, rerender } = render(<StatusGlyph status="success" />);
    const svg = () => container.querySelector("svg")!;
    expect(svg()).toHaveAttribute("width", "12");
    expect(svg()).toHaveAttribute("height", "12");
    expect(svg()).toHaveAttribute("aria-hidden", "true");
    rerender(<StatusGlyph status="success" size={16} className="mine" />);
    expect(svg()).toHaveAttribute("width", "16");
    expect(svg()).toHaveClass("mine");
  });
});
