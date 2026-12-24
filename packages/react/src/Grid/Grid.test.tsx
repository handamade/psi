import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { createRef } from "react";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Grid } from "./Grid.js";

const css = () => readFileSync(join(import.meta.dirname, "grid.module.css"), "utf8");
const rule = (sel: string) => new RegExp(`\\.${sel}\\s*\\{([^}]*)\\}`).exec(css())?.[1] ?? "";
const root = (c: HTMLElement) => c.firstElementChild as HTMLElement;

describe("Grid (D193)", () => {
  it("is a div with no role, at the density's gap (D196) and columns of 240px", () => {
    const { container } = render(<Grid><span>A</span></Grid>);
    expect(root(container).tagName).toBe("DIV");
    expect(root(container)).not.toHaveAttribute("role");
    expect(root(container).className).toMatch(/gapDefault/);
    expect(rule("gapDefault")).toMatch(/gap:\s*var\(--psi-grid-gap\)/);
    expect(root(container).style.getPropertyValue("--_psi-grid-min")).toBe("240px");
  });

  it("takes a column width in px, a gap and stretch, and keeps the caller's style", () => {
    const { container } = render(<Grid minColumnWidth={196} gap={8} stretch style={{ color: "red" }}>x</Grid>);
    expect(root(container).style.getPropertyValue("--_psi-grid-min")).toBe("196px");
    expect(root(container).style.color).toBe("red");
    expect(root(container).className).toMatch(/gap8/);
    expect(root(container).className).not.toMatch(/gapDefault/);
    expect(root(container).className).toMatch(/stretch/);
  });

  it("repeats equal columns, never wider than the grid", () => {
    const min = String.raw`minmax\(min\(var\(--_psi-grid-min\), 100%\), 1fr\)`;
    expect(rule("grid")).toMatch(new RegExp(String.raw`repeat\(auto-fill, ${min}\)`));
    expect(rule("stretch")).toMatch(new RegExp(String.raw`repeat\(auto-fit, ${min}\)`));
    for (const g of [4, 8, 12, 16, 24, 32]) {
      expect(rule(`gap${g}`), `gap${g}`).toMatch(new RegExp(`gap:\\s*var\\(--psi-space-${g}\\)`));
    }
  });

  it.each(["ul", "ol"] as const)("as %s it is a list, and says so", (as) => {
    render(<Grid as={as} aria-label="Steps"><li>One</li><li>Two</li></Grid>);
    const list = screen.getByRole("list", { name: "Steps" });
    expect(list.tagName).toBe(as.toUpperCase());
    expect(list).toHaveAttribute("role", "list"); // Safari drops it from a list without markers
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
  });

  it("passes host props, className and ref through", () => {
    const ref = createRef<HTMLElement>();
    const { container } = render(<Grid ref={ref} id="g" className="mine">x</Grid>);
    expect(ref.current).toBe(root(container));
    expect(root(container)).toHaveAttribute("id", "g");
    expect(root(container).className).toMatch(/mine/);
  });
});
