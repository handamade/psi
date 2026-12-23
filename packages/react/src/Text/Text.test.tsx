import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { createRef } from "react";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Text } from "./Text.js";

const css = () => readFileSync(join(import.meta.dirname, "text.module.css"), "utf8");
const rule = (sel: string) => new RegExp(`\\.${sel}\\s*\\{([^}]*)\\}`).exec(css())?.[1] ?? "";

describe("Text (D109)", () => {
  it("renders a paragraph by default, with no margin", () => {
    const { container } = render(<Text>Hello</Text>);
    const el = container.firstElementChild as HTMLElement;
    expect(el.tagName).toBe("P");
    expect(el.className).toMatch(/text/);
    expect(rule("text")).toMatch(/margin:\s*0;/);
    expect(rule("text")).toMatch(/color:\s*var\(--psi-text-fg\)/);
  });

  it("renders the element `as` names, independent of size", () => {
    render(<Text as="h3" size={16} weight="medium">Nothing here</Text>);
    expect(screen.getByRole("heading", { level: 3, name: "Nothing here" })).toBeInTheDocument();
  });

  it("maps size and weight onto the matching text style", () => {
    const styles: Array<[12 | 14 | 16 | 18 | 24, "regular" | "medium", string]> = [
      [12, "regular", "12-16-regular"], [12, "medium", "12-16-medium"],
      [14, "regular", "14-20-regular"], [14, "medium", "14-20-medium"],
      [16, "regular", "16-24-regular"], [16, "medium", "16-24-medium"],
      [18, "regular", "18-28-regular"], [18, "medium", "18-28-medium"],
      [24, "regular", "24-32-regular"], [24, "medium", "24-32-medium"],
    ];
    for (const [size, weight, style] of styles) {
      const { container, unmount } = render(<Text size={size} weight={weight}>x</Text>);
      const cls = `s${size}${weight === "medium" ? "Medium" : "Regular"}`;
      expect((container.firstElementChild as HTMLElement).className).toMatch(new RegExp(cls));
      expect(rule(cls), cls).toMatch(new RegExp(`font:\\s*var\\(--psi-text-${style}\\)`));
      unmount();
    }
  });

  it("draws h2 to h4 in the heading face, at every size and weight, and nothing else (D195)", () => {
    for (const [size, line] of [[12, 16], [14, 20], [16, 24], [18, 28], [24, 32]] as const) {
      for (const weight of ["regular", "medium"] as const) {
        const suffix = `${size}${weight === "medium" ? "Medium" : "Regular"}`;
        for (const as of ["h2", "h3", "h4"] as const) {
          const { container, unmount } = render(<Text as={as} size={size} weight={weight}>x</Text>);
          expect((container.firstElementChild as HTMLElement).className).toMatch(new RegExp(`h${suffix}`));
          unmount();
        }
        for (const as of ["p", "span", "div"] as const) {
          const { container, unmount } = render(<Text as={as} size={size} weight={weight}>x</Text>);
          expect((container.firstElementChild as HTMLElement).className).not.toMatch(new RegExp(`h${suffix}`));
          unmount();
        }
        expect(rule(`h${suffix}`)).toMatch(new RegExp(`font:\\s*var\\(--psi-text-heading-${size}-${line}-${weight}\\)`));
      }
    }
  });

  it("defaults to 14 regular, primary tone", () => {
    const { container } = render(<Text>x</Text>);
    const cls = (container.firstElementChild as HTMLElement).className;
    expect(cls).toMatch(/s14Regular/);
    expect(cls).not.toMatch(/secondary/);
  });

  it("the secondary tone binds the secondary foreground", () => {
    const { container } = render(<Text tone="secondary">x</Text>);
    expect((container.firstElementChild as HTMLElement).className).toMatch(/secondary/);
    expect(rule("secondary")).toMatch(/color:\s*var\(--psi-text-fg-secondary\)/);
  });

  it("passes host props, className and ref through", () => {
    const ref = createRef<HTMLElement>();
    const { container } = render(<Text ref={ref} id="t" className="mine">x</Text>);
    const el = container.firstElementChild as HTMLElement;
    expect(ref.current).toBe(el);
    expect(el).toHaveAttribute("id", "t");
    expect(el.className).toMatch(/mine/);
  });
});

describe("Text struck (D153)", () => {
  it("strikes the element and starts with a hidden word", () => {
    const { container } = render(<Text struck>Meeting on Monday.</Text>);
    const p = container.querySelector("p")!;
    expect(p).toHaveClass("psi-struck");
    expect(p.firstElementChild).toHaveClass("psi-sr-only");
    expect(p.firstElementChild).toHaveTextContent("No longer current:");
  });

  it("struckLabel replaces the word, and null drops it", () => {
    const { container, rerender } = render(<Text struck struckLabel="Moved:">Monday</Text>);
    expect(container.querySelector(".psi-sr-only")).toHaveTextContent("Moved:");
    rerender(<Text struck struckLabel={null}>Monday</Text>);
    expect(container.querySelector(".psi-sr-only")).toBeNull();
  });

  it("is not struck by default", () => {
    const { container } = render(<Text struckLabel="Moved:">Monday</Text>);
    expect(container.querySelector("p")).not.toHaveClass("psi-struck");
    expect(container.querySelector(".psi-sr-only")).toBeNull();
  });

  it("carries data-struck when struck, and passes on one the caller set (D173)", () => {
    const { container, rerender } = render(<Text struck>Monday</Text>);
    expect(container.querySelector("p")).toHaveAttribute("data-struck", "");
    rerender(<Text>Monday</Text>);
    expect(container.querySelector("p")).not.toHaveAttribute("data-struck");
    // An app that struck a Text by class may already mark it this way.
    rerender(<Text className="psi-struck" {...{ "data-struck": "" }}>Monday</Text>);
    expect(container.querySelector("p")).toHaveAttribute("data-struck", "");
  });
});
