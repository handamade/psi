import { render, screen } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { containerQueries } from "../../../tokens/src/scales/layout.js";
import { Card } from "./Card.js";

const css = () => readFileSync(join(import.meta.dirname, "card.module.css"), "utf8");
const root = (c: HTMLElement) => c.firstElementChild as HTMLElement;

describe("Card", () => {
  it("renders children in the body", () => {
    render(<Card><p>Body copy</p></Card>);
    expect(screen.getByText("Body copy")).toBeInTheDocument();
  });
  it("renders the media slot", () => {
    render(<Card media={<img alt="cover" src="x.jpg" />}>text</Card>);
    expect(screen.getByAltText("cover")).toBeInTheDocument();
  });
  it("applies featured and hoverLift classes", () => {
    const { container } = render(<Card variant="featured" hoverLift>x</Card>);
    expect(root(container).className).toMatch(/featured/);
    expect(root(container).className).toMatch(/hoverLift/);
  });
});

describe("Card by its own width, lift and edge (D193)", () => {
  it("featured reads its own width, never the window's", () => {
    const m = /@container psi-card \(width >= (\d+)px\)/.exec(css());
    expect(Number(m?.[1])).toBe(containerQueries.cardFeatured);
    expect(css()).not.toMatch(/@media \(max-width/);
  });

  it("lifts only with a working link or button inside, by pointer and by keyboard", () => {
    const press = String.raw`:is\(a\[href\], button:not\(:disabled\)\)`;
    expect(css()).toMatch(new RegExp(String.raw`\.hoverLift:hover:has\(${press}\)`));
    expect(css()).toMatch(new RegExp(String.raw`\.hoverLift:has\(${press}:focus-visible\)`));
    expect(css()).toMatch(/a\[href\]:is\(:hover, :focus-visible\) \.hoverLift/);
    expect(css()).not.toMatch(/\.hoverLift:hover\s*[,{]/);
  });

  it("has a solid edge by default and a dashed one with edge", () => {
    const { container, rerender } = render(<Card>x</Card>);
    expect(root(container).className).not.toMatch(/dashed/);
    rerender(<Card edge="solid">x</Card>);
    expect(root(container).className).not.toMatch(/dashed/);
    rerender(<Card edge="dashed">x</Card>);
    expect(root(container).className).toMatch(/dashed/);
    expect(root(container)).not.toHaveAttribute("edge");
    const rule = /\.dashed\s*\{([^}]*)\}/.exec(css())?.[1] ?? "";
    expect(rule).toMatch(/border-style:\s*dashed;/);
    expect(rule).toMatch(/border-color:\s*var\(--psi-card-border-dashed\);/);
  });
});
