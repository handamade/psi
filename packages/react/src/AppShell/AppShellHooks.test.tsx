// D188: what a test or a stylesheet finds the shell's parts and state by.
import { describe, it, expect, vi, afterEach } from "vitest";
import { act, render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { AppShell } from "./AppShell.js";
import type { AppShellProps } from "./AppShell.js";
import { AppShellBanner } from "./AppShellBanner.js";

function Shell({ children = <p>Page</p>, ...props }: Partial<AppShellProps>) {
  return (
    <AppShell
      header={<button aria-controls="sidebar">Menu</button>}
      sidebar={<nav aria-label="Main"><a href="#a">Inside</a></nav>}
      {...props}
    >
      {children}
    </AppShell>
  );
}

const root = () => document.querySelector<HTMLElement>("[data-psi-app-shell]")!;
const sidebar = () => document.getElementById("sidebar")!;
const scrollers = () => [...document.querySelectorAll<HTMLElement>("[data-psi-app-shell-sidebar-scroller]")];

describe("AppShell: hooks in the DOM (D188)", () => {
  for (const motion of ["instant", "slide"] as const) {
    it(`${motion}: the root says it is a shell, how the sidebar moves and whether it is open`, () => {
      const { container, rerender } = render(<Shell sidebarMotion={motion} />);
      expect(root()).toBe(container.firstElementChild);
      expect(root()).toHaveAttribute("data-psi-sidebar-motion", motion);
      expect(root()).toHaveAttribute("data-psi-sidebar-state", "open");
      rerender(<Shell sidebarMotion={motion} sidebarOpen={false} />);
      expect(root()).toHaveAttribute("data-psi-sidebar-state", "closed");
    });
  }

  it("names the element that scrolls: the sidebar, or under slide the wrapper inside it", () => {
    const { rerender } = render(<Shell />);
    expect(scrollers()).toEqual([sidebar()]);
    rerender(<Shell sidebarMotion="slide" />);
    expect(scrollers()).toEqual([sidebar().firstElementChild]);
  });

  it("names the banner wrapper, for the prop and for a page's own banner", () => {
    const banner = () => document.querySelector("[data-psi-app-shell-banner]");
    const { rerender } = render(<Shell />);
    expect(banner()).toBeNull();
    rerender(<Shell banner={<p>Stale</p>} />);
    expect(banner()).toHaveTextContent("Stale");
    expect(banner()).toBe(screen.getByRole("main").firstElementChild);
    rerender(<Shell><AppShellBanner>From the page</AppShellBanner></Shell>);
    expect(banner()).toHaveTextContent("From the page");
  });

  it("without sidebar content the state is closed and the motion instant", () => {
    render(<Shell sidebar={undefined} sidebarMotion="slide" />);
    expect(root()).toHaveAttribute("data-psi-sidebar-state", "closed");
    expect(root()).toHaveAttribute("data-psi-sidebar-motion", "instant");
  });

  it("is in the HTML a server sends", () => {
    const html = renderToString(<Shell sidebarOpen={false} />);
    expect(html).toContain("data-psi-app-shell=");
    expect(html).toContain('data-psi-sidebar-state="closed"');
  });
});

describe("AppShell: a closed sliding sidebar is inert (D188)", () => {
  afterEach(() => {
    delete (Element.prototype as { getAnimations?: unknown }).getAnimations;
  });

  it("so a test in jsdom can see it closed, and it is not when it opens again", () => {
    const { rerender } = render(<Shell sidebarMotion="slide" sidebarOpen={false} />);
    expect(sidebar()).toHaveAttribute("inert");
    rerender(<Shell sidebarMotion="slide" />);
    expect(sidebar()).not.toHaveAttribute("inert");
  });

  it("hands focus to the toggle first", () => {
    const { rerender } = render(<Shell sidebarMotion="slide" />);
    screen.getByText("Inside").focus();
    rerender(<Shell sidebarMotion="slide" sidebarOpen={false} />);
    expect(screen.getByRole("button", { name: "Menu" })).toHaveFocus();
    expect(sidebar()).toHaveAttribute("inert");
  });

  it("only once the close has ended", async () => {
    let finish = () => {};
    const finished = new Promise<void>((resolve) => (finish = resolve));
    Element.prototype.getAnimations = vi.fn(() => [{ finished }] as unknown as Animation[]);
    const { rerender } = render(<Shell sidebarMotion="slide" />);
    rerender(<Shell sidebarMotion="slide" sidebarOpen={false} />);
    expect(sidebar()).not.toHaveAttribute("inert");
    await act(async () => finish());
    expect(sidebar()).toHaveAttribute("inert");
  });

  it("not at all when it opens again before the close ends", async () => {
    let finish = () => {};
    const finished = new Promise<void>((resolve) => (finish = resolve));
    Element.prototype.getAnimations = vi.fn(() => [{ finished }] as unknown as Animation[]);
    const { rerender } = render(<Shell sidebarMotion="slide" />);
    rerender(<Shell sidebarMotion="slide" sidebarOpen={false} />);
    rerender(<Shell sidebarMotion="slide" />);
    await act(async () => finish());
    expect(sidebar()).not.toHaveAttribute("inert");
  });

  it("an instant sidebar stays `hidden` and is never inert", () => {
    render(<Shell sidebarOpen={false} />);
    expect(sidebar()).toHaveAttribute("hidden");
    expect(sidebar()).not.toHaveAttribute("inert");
  });
});
