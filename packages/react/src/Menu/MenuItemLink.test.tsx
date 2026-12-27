// { hidden: true } in the queries: jsdom's stylesheet hides every [popover]
// (see the header of MenuItem.test.tsx).
import { describe, it, expect, vi, afterEach } from "vitest";
import { act, createEvent, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { AnchorHTMLAttributes, ReactNode } from "react";
import { Menu } from "./Menu.js";
import { MenuItem } from "./MenuItem.js";
import { Button } from "../Button/Button.js";

const trigger = <Button size={32}>Actions</Button>;
const item = (name: string) => screen.getByRole("menuitem", { name, hidden: true });
const menu = (children: ReactNode, onClose = vi.fn()) => {
  render(<Menu open onClose={onClose} trigger={trigger}>{children}</Menu>);
  return onClose;
};
/** A press as the browser sends one. Says whether the link would be followed. */
const press = (el: HTMLElement, init: MouseEventInit = {}) => {
  const event = createEvent.click(el, { bubbles: true, cancelable: true, ...init });
  let followed = false;
  const watch = (e: Event) => { followed = !e.defaultPrevented; e.preventDefault(); };
  document.addEventListener("click", watch, { once: true });
  fireEvent(el, event);
  document.removeEventListener("click", watch);
  return followed;
};

/** As React Router's: its own handler runs after the caller's, unless that one
 * prevented the press; and it leaves a press with a modifier to the browser. */
const go = vi.fn();
function RouterLink({ to, onClick, ...rest }: { to: string } & AnchorHTMLAttributes<HTMLAnchorElement>) {
  return (
    <a
      {...rest}
      href={to}
      onClick={(event) => {
        onClick?.(event);
        if (event.defaultPrevented || event.metaKey) return;
        event.preventDefault();
        go(to);
      }}
    />
  );
}
afterEach(() => go.mockClear());

describe("MenuItem as a link (D204)", () => {
  it("with href is an anchor with the menuitem role, target and rel", () => {
    menu(<MenuItem href="/cards" target="_blank" rel="noreferrer">Cards</MenuItem>);
    const link = item("Cards");
    expect(link.tagName).toBe("A");
    expect(link).toHaveAttribute("href", "/cards");
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noreferrer");
    expect(link).toHaveAttribute("data-psi-menu-item");
  });

  it("a plain press calls onSelect, asks to close, and follows the link", () => {
    const calls: string[] = [];
    const onClose = menu(<MenuItem href="/cards" onSelect={() => calls.push("select")}>Cards</MenuItem>, vi.fn((r) => calls.push(r)));
    expect(press(item("Cards"))).toBe(true);
    expect(calls).toEqual(["select", "item-select"]);
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("a press that opens it elsewhere changes nothing here", () => {
    const onSelect = vi.fn();
    const onClose = menu(<MenuItem href="/cards" onSelect={onSelect}>Cards</MenuItem>);
    for (const init of [{ metaKey: true }, { ctrlKey: true }, { shiftKey: true }]) expect(press(item("Cards"), init)).toBe(true);
    expect(onSelect).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("Space follows it, as Enter does", async () => {
    const onClose = menu(<MenuItem href="#cards">Cards</MenuItem>);
    expect(item("Cards")).toHaveFocus();
    await userEvent.keyboard(" ");
    expect(onClose).toHaveBeenCalledExactlyOnceWith("item-select");
    await userEvent.keyboard("{Enter}");
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it("disabled, has no address, and stays reachable", () => {
    const onSelect = vi.fn();
    const onClose = menu(<><MenuItem href="/a" disabled onSelect={onSelect}>A</MenuItem><MenuItem disabled><RouterLink to="/b">B</RouterLink></MenuItem></>);
    for (const name of ["A", "B"]) {
      const link = item(name);
      expect(link).not.toHaveAttribute("href");
      expect(link).toHaveAttribute("aria-disabled", "true");
      press(link);
    }
    expect(item("A")).toHaveFocus();
    expect(onSelect).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
    expect(go).not.toHaveBeenCalled();
  });

  it("a focused router's link keeps the focus while it is disabled, and after (D227)", async () => {
    const list = (disabled: boolean, first = true) => (
      <Menu open onClose={() => {}} trigger={trigger}>
        {first && <MenuItem href="/a">A</MenuItem>}
        <MenuItem disabled={disabled}><RouterLink to="/b">B</RouterLink></MenuItem>
        <MenuItem href="/c">C</MenuItem>
      </Menu>
    );
    const { rerender } = render(list(false));
    act(() => item("B").focus());
    rerender(list(true));
    await waitFor(() => expect(item("B")).toHaveFocus());
    expect(item("B")).toHaveAttribute("aria-disabled", "true");
    rerender(list(false));
    await waitFor(() => expect(item("B")).toHaveFocus());
    expect(item("B")).toHaveAttribute("href", "/b");
    // Also when an item before it goes away in the same update.
    rerender(list(true, false));
    await waitFor(() => expect(document.body).not.toHaveFocus());
    expect(item("B")).toHaveFocus();
  });

  it("takes a router's link as its child, and leaves the way there to it", () => {
    const own = vi.fn();
    const onClose = menu(<MenuItem variant="danger"><RouterLink to="/cards" className="mine" onClick={own}>Cards</RouterLink></MenuItem>);
    const link = item("Cards");
    expect(link.tagName).toBe("A");
    expect(link).toHaveClass("item", "mine");
    expect(link).toHaveAttribute("data-variant", "danger");
    expect(link).toHaveAttribute("tabindex", "0");
    press(link);
    expect(own).toHaveBeenCalledOnce();
    expect(go).toHaveBeenCalledExactlyOnceWith("/cards");
    expect(onClose).toHaveBeenCalledExactlyOnceWith("item-select");
  });

  it("without onSelect, takes any one element as the link, and with it only one with an address", () => {
    const CardLink = (props: AnchorHTMLAttributes<HTMLAnchorElement>) => <a href="/cards/1" {...props}>Card 1</a>;
    const { unmount } = render(<MenuItem><CardLink /></MenuItem>);
    expect(screen.getByRole("menuitem", { name: "Card 1" }).tagName).toBe("A");
    unmount();
    render(<MenuItem onSelect={() => {}}><b>Rename</b></MenuItem>);
    expect(screen.getByRole("menuitem", { name: "Rename" }).tagName).toBe("BUTTON");
  });

  it("says in development that an item does nothing", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    render(<MenuItem>Cards</MenuItem>);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("Psi MenuItem"));
    warn.mockRestore();
  });
});
