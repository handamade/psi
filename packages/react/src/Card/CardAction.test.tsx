import { createRef } from "react";
import type { AnchorHTMLAttributes } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Checkbox } from "../Checkbox/Checkbox.js";
import { Card } from "./Card.js";
import { CardAction } from "./CardAction.js";

let warn: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  warn = vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => vi.restoreAllMocks());

const RouterLink = ({ to, ...rest }: AnchorHTMLAttributes<HTMLAnchorElement> & { to: string }) => <a href={to} {...rest} />;
const root = (c: HTMLElement) => c.firstElementChild as HTMLElement;
const marked = (c: HTMLElement) => c.querySelector("[data-psi-card-mark]") !== null;

describe("CardAction (D206)", () => {
  it("is a button with onClick, named by its own text", async () => {
    const onClick = vi.fn();
    const ref = createRef<HTMLButtonElement>();
    render(<Card><h3><CardAction ref={ref} className="mine" onClick={onClick}>Pro</CardAction></h3><p>For teams.</p></Card>);
    const button = screen.getByRole("button", { name: "Pro" });
    expect(button).toHaveAttribute("type", "button");
    expect(button).not.toHaveAttribute("aria-pressed");
    expect(button).toHaveClass("mine");
    expect(ref.current).toBe(button);
    await userEvent.click(button);
    expect(onClick).toHaveBeenCalledOnce();
  });

  it("is a link with href", () => {
    render(<Card><CardAction href="/pro" target="_blank" rel="noreferrer">Pro</CardAction></Card>);
    const link = screen.getByRole("link", { name: "Pro" });
    expect(link).toHaveAttribute("href", "/pro");
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).not.toHaveAttribute("type");
  });

  it("takes a router's own link, and keeps its class", () => {
    render(<Card selected><CardAction className="more"><RouterLink to="/pro" className="own">Pro</RouterLink></CardAction></Card>);
    const link = screen.getByRole("link", { name: "Pro" });
    expect(link).toHaveAttribute("href", "/pro");
    expect(link).toHaveClass("own", "more");
    expect(link.className).toMatch(/action/);
    expect(link).toHaveAttribute("aria-current", "true");
  });

  it("gives its ref the router's link, and the link keeps its own (D212)", () => {
    const ref = createRef<HTMLAnchorElement>();
    const own = createRef<HTMLAnchorElement>();
    let given: object = {};
    const Plain = (props: { to: string; children?: string }) => {
      given = props;
      return <a href={props.to}>{props.children}</a>;
    };
    const { rerender, unmount } = render(<Card><CardAction ref={ref}><RouterLink to="/pro">Pro</RouterLink></CardAction></Card>);
    expect(ref.current).toBe(screen.getByRole("link"));
    rerender(<Card><CardAction ref={ref}><a ref={own} href="/pro">Pro</a></CardAction></Card>);
    expect(ref.current).toBe(screen.getByRole("link"));
    expect(own.current).toBe(ref.current);
    unmount();
    expect(ref.current).toBeNull();
    expect(own.current).toBeNull();
    // Without a ref of its own it hands the link none, and the link's stays.
    render(<Card><CardAction><a ref={own} href="/pro">Pro</a></CardAction></Card>);
    expect(own.current).toBe(screen.getByRole("link"));
    render(<Card><CardAction><Plain to="/a">Plain</Plain></CardAction></Card>);
    expect(given).not.toHaveProperty("ref");
  });

  it("runs a callback ref's cleanup when the router's link goes (D212)", () => {
    const calls: string[] = [];
    const ref = (el: HTMLElement | null) => {
      calls.push(el ? "in" : "null");
      return () => void calls.push("out");
    };
    const { rerender, unmount } = render(<Card><CardAction ref={ref}><RouterLink to="/pro">Pro</RouterLink></CardAction></Card>);
    rerender(<Card><CardAction ref={ref}><RouterLink to="/pro">Plus</RouterLink></CardAction></Card>);
    expect(calls).toEqual(["in"]);
    unmount();
    expect(calls).toEqual(["in", "out"]);
  });

  it("keeps a router's className function and its own aria-current", () => {
    const NavLink = ({ className, to, ...rest }: { className?: (s: { active: boolean }) => string; to: string; children: string; "aria-current"?: "page" }) => (
      <a href={to} className={className?.({ active: true })} {...rest} />
    );
    render(<Card selected><CardAction><NavLink to="/pro" aria-current="page" className={({ active }) => (active ? "is-active" : "")}>Pro</NavLink></CardAction></Card>);
    const link = screen.getByRole("link");
    expect(link).toHaveClass("is-active");
    expect(link.className).toMatch(/action/);
    expect(link).toHaveAttribute("aria-current", "page");
  });

  it("says whether its card is selected: a button is pressed, a link is current", () => {
    const { rerender } = render(<Card selected={false}><CardAction onClick={() => {}}>Pro</CardAction></Card>);
    expect(screen.getByRole("button")).toHaveAttribute("aria-pressed", "false");
    rerender(<Card selected><CardAction onClick={() => {}}>Pro</CardAction></Card>);
    expect(screen.getByRole("button")).toHaveAttribute("aria-pressed", "true");
    rerender(<Card selected={false}><CardAction href="/pro">Pro</CardAction></Card>);
    expect(screen.getByRole("link")).not.toHaveAttribute("aria-current");
    rerender(<Card selected><CardAction href="/pro">Pro</CardAction></Card>);
    expect(screen.getByRole("link")).toHaveAttribute("aria-current", "true");
  });

  it("an inner card's action does not speak for the outer card", () => {
    render(<Card selected><CardAction onClick={() => {}}>Outer</CardAction><Card><CardAction onClick={() => {}}>Inner</CardAction></Card></Card>);
    expect(screen.getByRole("button", { name: "Inner" })).not.toHaveAttribute("aria-pressed");
  });

  it("aria-disabled keeps focus and does nothing, disabled takes no press", async () => {
    const onClick = vi.fn();
    render(<><Card><CardAction aria-disabled onClick={onClick}>Held</CardAction></Card><Card><CardAction disabled onClick={onClick}>Off</CardAction></Card></>);
    await userEvent.click(screen.getByRole("button", { name: "Held" }));
    expect(screen.getByRole("button", { name: "Held" })).toHaveFocus();
    await userEvent.click(screen.getByRole("button", { name: "Off" }));
    expect(onClick).not.toHaveBeenCalled();
  });
});

describe("Card selected (D206)", () => {
  it("draws the mark only while selected, hidden from a screen reader", () => {
    const { container, rerender } = render(<Card selected={false}><CardAction onClick={() => {}}>Pro</CardAction></Card>);
    expect(marked(container)).toBe(false);
    expect(root(container).className).not.toMatch(/selected/);
    expect(root(container)).not.toHaveAttribute("selected");
    rerender(<Card selected><CardAction onClick={() => {}}>Pro</CardAction></Card>);
    expect(marked(container)).toBe(true);
    expect(root(container).className).toMatch(/selected/);
    expect(container.querySelector("[data-psi-card-mark]")).toHaveAttribute("aria-hidden", "true");
  });

  it("draws no mark and keeps no room with selectedMark={false}, and still says it is chosen (D223)", () => {
    const card = (selected: boolean) => <Card selected={selected} selectedMark={false}><CardAction onClick={() => {}}>Pro</CardAction></Card>;
    const { container, rerender } = render(card(false));
    expect(root(container).className).not.toMatch(/markRoom|unmarked/);
    expect(root(container)).not.toHaveAttribute("selectedmark");
    rerender(card(true));
    expect(container.querySelector("[data-psi-card-mark]")).toBeNull();
    expect(root(container).className).toMatch(/unmarked/);
    expect(root(container).className).not.toMatch(/markRoom/);
    expect(screen.getByRole("button", { name: "Pro" })).toHaveAttribute("aria-pressed", "true");
  });

  it("keeps the mark's room as soon as selected is a boolean, where the mark meets the body", () => {
    const { container, rerender } = render(<Card selected={false}><p>x</p></Card>);
    expect(root(container).className).toMatch(/markRoom/);
    rerender(<Card><p>x</p></Card>);
    expect(root(container).className).not.toMatch(/markRoom/);
    rerender(<Card selected={false} media={<img alt="" />}><p>x</p></Card>);
    expect(root(container).className).not.toMatch(/markRoom/);
    rerender(<Card selected={false} variant="featured" media={<img alt="" />}><p>x</p></Card>);
    expect(root(container).className).toMatch(/markRoom/);
  });

  it("is a button around a title of its own markup, on or off", () => {
    const { rerender } = render(<Card><CardAction disabled><b>Pro</b></CardAction></Card>);
    expect(screen.getByRole("button", { name: "Pro" })).toBeDisabled();
    rerender(<Card><CardAction><b>Pro</b></CardAction></Card>);
    expect(screen.getByRole("button", { name: "Pro" })).toBeEnabled();
  });

  it("warns once when nothing announces it", () => {
    const { rerender } = render(<Card selected>Pro</Card>);
    rerender(<Card selected>Pro plan</Card>);
    expect(warn.mock.calls).toEqual([[expect.stringMatching(/^Card: selected, but nothing in it says so/)]]);
  });

  it.each([
    ["a CardAction", <Card key="c" selected><CardAction href="/pro">Pro</CardAction></Card>],
    ["a ticked Checkbox", <Card key="c" selected><Checkbox defaultChecked>Pro</Checkbox></Card>],
    ["a row it stands in", <div key="c" role="listbox"><div role="option" aria-selected="true"><Card selected>Pro</Card></div></div>],
  ])("does not warn with %s", (_name, card) => {
    render(card);
    expect(warn).not.toHaveBeenCalled();
  });
});
