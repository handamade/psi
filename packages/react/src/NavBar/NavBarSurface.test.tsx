import type { ReactNode } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { AppShell } from "../AppShell/AppShell.js";
import { NavBar } from "./NavBar.js";

const bar = () => screen.getByRole("banner");
const scrolled = () => bar().hasAttribute("data-psi-scrolled");
const scrollTo = (el: Element, top: number, target: Element | Document = el) => {
  el.scrollTop = top;
  fireEvent.scroll(target);
};
const page = document.documentElement;
Object.defineProperty(document, "scrollingElement", { value: page, configurable: true });

afterEach(() => {
  page.scrollTop = 0;
  document.body.removeAttribute("style");
  page.removeAttribute("style");
});

describe('NavBar surface="scrolled" (D213)', () => {
  it("marks the bar while the window is scrolled", () => {
    render(<NavBar surface="scrolled" brand="Psi" />);
    expect(scrolled()).toBe(false);
    scrollTo(page, 1, document);
    expect(scrolled()).toBe(true);
    scrollTo(page, 0, document);
    expect(scrolled()).toBe(false);
  });

  it("starts marked on a page that is scrolled already", () => {
    page.scrollTop = 300;
    render(<NavBar surface="scrolled" brand="Psi" />);
    expect(scrolled()).toBe(true);
  });

  it("in the header of an AppShell follows main, not the window", () => {
    render(<AppShell header={<NavBar surface="scrolled" brand="Psi" />}>Page</AppShell>);
    scrollTo(page, 50, document);
    expect(scrolled()).toBe(false);
    scrollTo(screen.getByRole("main"), 50);
    expect(scrolled()).toBe(true);
  });

  const Box = ({ children }: { children: ReactNode }) => <div data-testid="box" style={{ overflowY: "auto" }}><div>{children}</div></div>;

  it("in a box that scrolls follows the box, inside an AppShell's main too", () => {
    render(<AppShell><Box><NavBar surface="scrolled" brand="Psi" /></Box></AppShell>);
    const header = screen.getByText("Psi").closest("header")!;
    scrollTo(screen.getByRole("main"), 50);
    expect(header).not.toHaveAttribute("data-psi-scrolled");
    scrollTo(screen.getByTestId("box"), 50);
    expect(header).toHaveAttribute("data-psi-scrolled");
  });

  it("in a shadow root follows the main around its host", () => {
    render(<AppShell header={<div data-testid="host" />}>Page</AppShell>);
    const root = screen.getByTestId("host").attachShadow({ mode: "open" });
    const inside = root.appendChild(document.createElement("div"));
    render(<NavBar surface="scrolled" brand="Psi" />, { container: inside });
    scrollTo(screen.getByRole("main"), 50);
    expect(root.querySelector("header")).toHaveAttribute("data-psi-scrolled");
  });

  it("follows a body that scrolls by itself", () => {
    page.style.overflowY = "hidden";
    document.body.style.overflowY = "auto";
    render(<NavBar surface="scrolled" brand="Psi" />);
    scrollTo(document.body, 20);
    expect(scrolled()).toBe(true);
  });

  it("marks nothing by default, and takes the mark off when the prop goes", () => {
    page.scrollTop = 300;
    const { rerender } = render(<NavBar brand="Psi" />);
    expect(scrolled()).toBe(false);
    rerender(<NavBar brand="Psi" surface="scrolled" />);
    expect(scrolled()).toBe(true);
    rerender(<NavBar brand="Psi" surface="always" />);
    expect(scrolled()).toBe(false);
  });
});
