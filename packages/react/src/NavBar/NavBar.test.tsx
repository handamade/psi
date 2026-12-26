import { readFileSync } from "node:fs";
import { join } from "node:path";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { NavBar } from "./NavBar.js";

describe("NavBar", () => {
  it("renders brand, links, and actions slots", () => {
    render(
      <NavBar brand={<a href="/">DK</a>} actions={<button>Theme</button>}>
        <a href="#work">Work</a>
      </NavBar>,
    );
    expect(screen.getByText("DK")).toBeInTheDocument();
    expect(screen.getByRole("navigation")).toContainElement(screen.getByText("Work"));
    expect(screen.getByText("Theme")).toBeInTheDocument();
  });

  it("lays out slots inside a psi-container (HAN-40: pre-D42 class name lost the gutter padding)", () => {
    render(
      <NavBar brand={<a href="/">DK</a>}>
        <a href="#work">Work</a>
      </NavBar>,
    );
    const inner = screen.getByRole("navigation").parentElement;
    expect(inner).toHaveClass("psi-container");
    expect(inner?.className).not.toMatch(/\bds-container\b/);
  });

  it("renders a banner landmark wrapping the nav", () => {
    render(
      <NavBar brand={<a href="/">DK</a>}>
        <a href="#work">Work</a>
      </NavBar>,
    );
    const banner = screen.getByRole("banner");
    expect(banner.tagName).toBe("HEADER");
    expect(banner).toContainElement(screen.getByRole("navigation"));
  });
});

describe("D88", () => {
  it("renders no <nav> when it has no children", () => {
    const { container } = render(<NavBar brand={<a href="/">DK</a>} actions={<button>Theme</button>} />);
    expect(container.querySelector("nav")).toBeNull();
    expect(screen.getByText("Theme")).toBeInTheDocument();
  });

  it("renders no <nav> for children that are all empty", () => {
    const { container } = render(<NavBar brand={<a href="/">DK</a>}>{null}{false}</NavBar>);
    expect(container.querySelector("nav")).toBeNull();
  });

  it("navLabel names the navigation landmark", () => {
    render(
      <NavBar navLabel="Primary">
        <a href="#work">Work</a>
      </NavBar>,
    );
    expect(screen.getByRole("navigation", { name: "Primary" })).toBeInTheDocument();
  });

  it("fluid drops psi-container for the fluid row", () => {
    render(
      <NavBar fluid brand={<a href="/">DK</a>}>
        <a href="#work">Work</a>
      </NavBar>,
    );
    const inner = screen.getByRole("navigation").parentElement;
    expect(inner).not.toHaveClass("psi-container");
    expect(inner?.className).toMatch(/fluid/);
  });

  it("keeps psi-container and no fluid class by default", () => {
    render(
      <NavBar>
        <a href="#work">Work</a>
      </NavBar>,
    );
    const inner = screen.getByRole("navigation").parentElement;
    expect(inner).toHaveClass("psi-container");
    expect(inner?.className).not.toMatch(/fluid/);
  });

  it("keeps rest props on the header", () => {
    render(
      <NavBar data-testid="bar" navLabel="Primary" fluid>
        <a href="#work">Work</a>
      </NavBar>,
    );
    expect(screen.getByTestId("bar").tagName).toBe("HEADER");
  });
});

describe("D110", () => {
  it("draws its line at --psi-navbar-border-width", () => {
    // jsdom does no layout, so this reads the rule; the bar's height is measured
    // in a browser by apps/storybook/vr/app-shell.interaction.spec.ts.
    const css = readFileSync(join(import.meta.dirname, "navbar.module.css"), "utf8");
    expect(css).toContain("border-bottom: var(--psi-navbar-border-width) solid var(--psi-navbar-border);");
  });
});

describe("D111", () => {
  it("sets its own text colour, so plain text does not inherit the page's", () => {
    // jsdom resolves no custom properties, so this reads the rule; the colour is
    // measured under a sub-theme by apps/storybook/vr/app-shell.interaction.spec.ts.
    const css = readFileSync(join(import.meta.dirname, "navbar.module.css"), "utf8");
    expect(css).toContain("color: var(--psi-navbar-fg);");
  });
});

describe("D140", () => {
  it('brandAlign="sidebar" lays the row out fluid and marks the bar', () => {
    render(
      <NavBar brandAlign="sidebar" brand={<a href="/">DK</a>}>
        <a href="#work">Work</a>
      </NavBar>,
    );
    const inner = screen.getByRole("navigation").parentElement;
    expect(inner).not.toHaveClass("psi-container");
    expect(inner?.className).toMatch(/fluid/);
    expect(screen.getByRole("banner").className).toMatch(/brandSidebar/);
  });

  it("without brandAlign the bar carries no brand column", () => {
    render(<NavBar fluid brand={<a href="/">DK</a>} />);
    expect(screen.getByRole("banner").className).not.toMatch(/brandSidebar/);
  });

  it("sizes the brand from its two tokens with logical properties only", () => {
    const css = readFileSync(join(import.meta.dirname, "navbar.module.css"), "utf8");
    const rule = css.slice(css.indexOf(".brandSidebar .brand {"));
    const body = rule.slice(0, rule.indexOf("}"));
    expect(body).toContain("margin-inline-start: calc(var(--psi-navbar-brand-inset) - var(--psi-navbar-gutter));");
    expect(body).toContain("inline-size: calc(var(--psi-navbar-brand-width) - var(--psi-navbar-brand-inset));");
    expect(body).not.toMatch(/\b(width|margin-left|margin-right|left|right):/);
  });
});

describe("NavBar in a window under 320px (D189)", () => {
  // Measured in a browser by apps/storybook/vr/navbar.interaction.spec.ts.
  const css = readFileSync(join(import.meta.dirname, "navbar.module.css"), "utf8");
  it("shrinks the gap, wraps the actions and lets the bar grow, only there", () => {
    const at = css.indexOf("@media (width < 320px)");
    expect(at).toBeGreaterThan(-1);
    const narrow = css.slice(at);
    expect(narrow).toContain("gap: var(--psi-space-8);");
    expect(narrow).toContain("min-height: var(--psi-navbar-height);");
    expect(narrow).toContain("flex-wrap: wrap;");
    expect(css.slice(0, at)).not.toContain("flex-wrap");
    expect(css.slice(0, at)).toContain("height: var(--psi-navbar-height);");
  });
});

describe("NavBar hideLinksBelow (D225)", () => {
  const nav = () => screen.getByRole("navigation");
  const bar = (hideLinksBelow?: 560 | 960) => (
    <NavBar hideLinksBelow={hideLinksBelow}>
      <a href="#work">Work</a>
    </NavBar>
  );

  it("marks the links for the window it is given, and nothing without it", () => {
    const { rerender } = render(bar());
    expect(nav().className).not.toMatch(/hiddenBelow/);
    rerender(bar(560));
    expect(nav().className).toMatch(/hiddenBelow560/);
    rerender(bar(960));
    expect(nav().className).toMatch(/hiddenBelow960/);
    expect(screen.getByRole("banner")).not.toHaveAttribute("hideLinksBelow");
  });
});
