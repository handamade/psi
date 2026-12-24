import { createRef } from "react";
import type { ComponentProps } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { PsiProvider } from "../PsiProvider/PsiProvider.js";
import { Breadcrumb } from "./Breadcrumb.js";
import { BreadcrumbItem } from "./BreadcrumbItem.js";

const Link = ({ to, ...rest }: { to: string } & ComponentProps<"a">) => <a {...rest} href={to} />;

const levels = () => [
  <BreadcrumbItem key="1" href="/">Home</BreadcrumbItem>,
  <BreadcrumbItem key="2"><Link to="/cards">Cards</Link></BreadcrumbItem>,
  <BreadcrumbItem key="3">Berlin</BreadcrumbItem>,
  <BreadcrumbItem key="4" href="/cards/berlin/blocked">Blocked</BreadcrumbItem>,
  <BreadcrumbItem key="5" current>Card 4021</BreadcrumbItem>,
];
const shown = () => screen.getAllByRole("listitem").map((li) => li.textContent);

describe("Breadcrumb (D204)", () => {
  it("is a named landmark around a list of the levels", () => {
    render(<Breadcrumb>{levels()}</Breadcrumb>);
    const nav = screen.getByRole("navigation", { name: "Breadcrumb" });
    expect(within(nav).getByRole("list").tagName).toBe("OL");
    expect(shown()).toEqual(["Home", "Cards", "Berlin", "Blocked", "Card 4021"]);
    expect(within(nav).getAllByRole("link").map((a) => a.getAttribute("href"))).toEqual([
      "/", "/cards", "/cards/berlin/blocked",
    ]);
  });

  it("marks the current page, on the text or on the link", () => {
    const { rerender } = render(<Breadcrumb><BreadcrumbItem current>Card</BreadcrumbItem></Breadcrumb>);
    expect(screen.getByText("Card")).toHaveAttribute("aria-current", "page");
    rerender(<Breadcrumb><BreadcrumbItem current href="/c">Card</BreadcrumbItem></Breadcrumb>);
    expect(screen.getByRole("link")).toHaveAttribute("aria-current", "page");
    rerender(<Breadcrumb><BreadcrumbItem current><Link to="/c">Card</Link></BreadcrumbItem></Breadcrumb>);
    expect(screen.getByRole("link")).toHaveAttribute("aria-current", "page");
  });

  it("warns about a link it cannot see, which would be no link in the menu", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const Hidden = () => <a href="/x">Cards</a>;
    render(<Breadcrumb><BreadcrumbItem><Hidden /></BreadcrumbItem></Breadcrumb>);
    expect(warn.mock.calls.flat().join()).toContain("Psi BreadcrumbItem");
    warn.mockClear();
    render(<Breadcrumb>{levels()}</Breadcrumb>);
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });

  it("takes levels in fragments and in components of the app's", () => {
    const Own = () => <BreadcrumbItem href="/own">Own</BreadcrumbItem>;
    render(<Breadcrumb><><BreadcrumbItem href="/">Home</BreadcrumbItem><Own /></>{false}<BreadcrumbItem current>Card</BreadcrumbItem></Breadcrumb>);
    expect(shown()).toEqual(["Home", "Own", "Card"]);
  });

  it("takes its words from the prop, then the provider", () => {
    const { rerender } = render(
      <PsiProvider words={{ Breadcrumb: { "aria-label": "Pfad" } }}><Breadcrumb>{levels()}</Breadcrumb></PsiProvider>,
    );
    expect(screen.getByRole("navigation")).toHaveAccessibleName("Pfad");
    rerender(<PsiProvider words={{ Breadcrumb: { "aria-label": "Pfad" } }}><Breadcrumb aria-label="Karte">{levels()}</Breadcrumb></PsiProvider>);
    expect(screen.getByRole("navigation")).toHaveAccessibleName("Karte");
  });

  it("passes refs, classes and other props on", () => {
    const nav = createRef<HTMLElement>();
    const li = createRef<HTMLLIElement>();
    render(<Breadcrumb ref={nav} className="mine" data-x="1"><BreadcrumbItem ref={li} className="theirs" data-y="2">A</BreadcrumbItem></Breadcrumb>);
    expect(nav.current).toHaveClass("mine");
    expect(nav.current).toHaveAttribute("data-x", "1");
    expect(li.current).toHaveClass("theirs");
    expect(li.current).toHaveAttribute("data-y", "2");
  });
});

describe("Breadcrumb without room (D204)", () => {
  let room = 0;
  let resized: () => void = () => {};
  beforeEach(() => {
    // Every level is 100px wide, the button 40, and there is no gap.
    vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockImplementation(() => room);
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
      return { width: this.querySelector("button[aria-haspopup]") ? 40 : 100 } as DOMRect;
    });
    vi.stubGlobal("ResizeObserver", class {
      constructor(callback: () => void) { resized = callback; }
      observe() {}
      disconnect() {}
    });
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });
  const resize = (to: number) => act(() => { room = to; resized(); });
  const more = () => screen.getByRole("button");

  it("shows the whole path where it fits, and no button", () => {
    room = 500;
    render(<Breadcrumb>{levels()}</Breadcrumb>);
    expect(shown()).toHaveLength(5);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("puts levels from the second on behind a button, which opens them as a menu of links", async () => {
    room = 340;
    render(<Breadcrumb>{levels()}</Breadcrumb>);
    expect(shown()).toEqual(["Home", expect.any(String), "Blocked", "Card 4021"]);
    expect(more()).toHaveAccessibleName("Show 2 more levels");
    await userEvent.click(more());
    const items = screen.getAllByRole("menuitem", { hidden: true });
    expect(items.map((el) => [el.textContent, el.getAttribute("href"), el.getAttribute("aria-disabled")])).toEqual([
      ["Cards", "/cards", null],
      ["Berlin", null, "true"],
    ]);
  });

  it("says one level in the singular, and takes the provider's word", () => {
    room = 440;
    const { rerender } = render(<Breadcrumb>{levels()}</Breadcrumb>);
    expect(more()).toHaveAccessibleName("Show 1 more level");
    rerender(<Breadcrumb moreLabel={(n) => `Noch ${n}`}>{levels()}</Breadcrumb>);
    expect(more()).toHaveAccessibleName("Noch 1");
  });

  it("gives levels back when there is room again", () => {
    room = 140;
    render(<Breadcrumb>{levels()}</Breadcrumb>);
    expect(shown()).toEqual([expect.any(String), "Card 4021"]);
    resize(500);
    expect(shown()).toHaveLength(5);
  });

  it("keeps the hidden levels in the page", () => {
    room = 140;
    render(<Breadcrumb>{levels()}</Breadcrumb>);
    expect(document.querySelectorAll("li[hidden]")).toHaveLength(4);
  });

  it("moves focus to the button when its level goes, and back when the button goes", () => {
    room = 500;
    render(<Breadcrumb>{levels()}</Breadcrumb>);
    screen.getByRole("link", { name: "Cards" }).focus();
    resize(340);
    expect(more()).toHaveFocus();
    resize(500);
    expect(screen.getByRole("link", { name: "Cards" })).toHaveFocus();
  });

  it("leaves focus alone elsewhere", () => {
    room = 500;
    render(<Breadcrumb>{levels()}</Breadcrumb>);
    screen.getByRole("link", { name: "Home" }).focus();
    resize(340);
    expect(screen.getByRole("link", { name: "Home" })).toHaveFocus();
  });
});
