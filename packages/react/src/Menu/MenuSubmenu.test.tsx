// { hidden: true } in the queries: jsdom's stylesheet hides every [popover]
// (see the header of MenuItem.test.tsx). The pointer's way, places and the top
// layer are in apps/storybook/vr/submenu.interaction.spec.ts.
import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createRef, useState } from "react";
import { afterEach, beforeEach, describe, it, expect, vi } from "vitest";
import { Menu } from "./Menu.js";
import { MenuCheckboxItem } from "./MenuCheckboxItem.js";
import { MenuItem } from "./MenuItem.js";
import { MenuSubmenu } from "./MenuSubmenu.js";
import { Button } from "../Button/Button.js";

const item = (name: string) => screen.getByRole("menuitem", { name, hidden: true });
const submenu = (name: string) => document.getElementById(item(name).getAttribute("aria-controls")!)!;
const isOpen = (name: string) => submenu(name).hasAttribute("data-open");

function Demo({ onClose = () => {}, onSelect = () => {}, dir }: { onClose?: (r: string) => void; onSelect?: (v: string) => void; dir?: "rtl" }) {
  const [open, setOpen] = useState(true);
  return (
    <div dir={dir}>
      <Menu
        open={open}
        onClose={(reason) => { onClose(reason); setOpen(false); }}
        trigger={<Button size={32} onClick={() => setOpen((o) => !o)}>Actions</Button>}
      >
        <MenuItem onSelect={() => onSelect("rename")}>Rename</MenuItem>
        <MenuSubmenu label="Move to">
          <MenuItem onSelect={() => onSelect("inbox")}>Inbox</MenuItem>
          <MenuItem onSelect={() => onSelect("later")}>Later</MenuItem>
          <MenuSubmenu label="Projects">
            <MenuItem onSelect={() => onSelect("psi")}>Psi</MenuItem>
          </MenuSubmenu>
        </MenuSubmenu>
        <MenuSubmenu label="Share">
          <MenuItem onSelect={() => onSelect("link")}>By link</MenuItem>
        </MenuSubmenu>
        <MenuSubmenu label="Print" disabled>
          <MenuItem onSelect={() => {}}>A4</MenuItem>
        </MenuSubmenu>
      </Menu>
    </div>
  );
}
const to = async (keys: string) => userEvent.keyboard(keys);

describe("MenuSubmenu (D204)", () => {
  it("is an item that says it has a menu, and names it", () => {
    const ref = createRef<HTMLButtonElement>();
    render(<Menu open onClose={() => {}} trigger={<Button>Actions</Button>}><MenuSubmenu ref={ref} label="Move to"><MenuItem onSelect={() => {}}>Inbox</MenuItem></MenuSubmenu></Menu>);
    const own = item("Move to");
    expect(ref.current).toBe(own);
    expect(own).toHaveAttribute("aria-haspopup", "menu");
    expect(own).toHaveAttribute("aria-expanded", "false");
    expect(submenu("Move to")).toHaveAttribute("role", "menu");
    expect(submenu("Move to")).toHaveAttribute("aria-labelledby", own.id);
    expect(submenu("Move to")).toHaveAttribute("popover", "manual");
    expect(own.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
  });

  it.each(["{ArrowRight}", "{Enter}", " "])("%s opens it on its first item, and Arrow Left goes back", async (key) => {
    render(<Demo />);
    await to("{ArrowDown}");
    expect(item("Move to")).toHaveFocus();
    await to(key);
    expect(item("Move to")).toHaveAttribute("aria-expanded", "true");
    expect(isOpen("Move to")).toBe(true);
    expect(item("Inbox")).toHaveFocus();
    await to("{ArrowLeft}");
    expect(isOpen("Move to")).toBe(false);
    expect(item("Move to")).toHaveFocus();
  });

  it("in right-to-left the arrows swap", async () => {
    render(<Demo dir="rtl" />);
    await to("{ArrowDown}{ArrowRight}");
    expect(isOpen("Move to")).toBe(false);
    await to("{ArrowLeft}");
    expect(item("Inbox")).toHaveFocus();
    await to("{ArrowRight}");
    expect(item("Move to")).toHaveFocus();
  });

  it("Escape closes one level, and only the last one tells the app", async () => {
    const onClose = vi.fn();
    render(<Demo onClose={onClose} />);
    await to("{ArrowDown}{ArrowRight}{End}{ArrowRight}");
    expect(item("Psi")).toHaveFocus();
    await to("{Escape}");
    expect(item("Projects")).toHaveFocus();
    expect(isOpen("Move to")).toBe(true);
    await to("{Escape}");
    expect(item("Move to")).toHaveFocus();
    expect(onClose).not.toHaveBeenCalled();
    await to("{Escape}");
    expect(onClose).toHaveBeenCalledExactlyOnceWith("esc");
    expect(screen.getByRole("button", { name: "Actions" })).toHaveFocus();
  });

  it("the arrows, Home, End and letters stay in their level", async () => {
    render(<Demo />);
    await to("{End}");
    expect(item("Print")).toHaveFocus();
    await to("{ArrowDown}");
    expect(item("Rename")).toHaveFocus();
    await to("i");
    expect(item("Rename")).toHaveFocus();
    await to("{ArrowDown}{ArrowRight}{ArrowUp}");
    expect(item("Projects")).toHaveFocus();
    await to("{ArrowDown}{ArrowDown}");
    expect(item("Later")).toHaveFocus();
    await to("p");
    expect(item("Projects")).toHaveFocus();
  });

  it("an item in it closes everything, and focus goes to the trigger", async () => {
    const onClose = vi.fn();
    const onSelect = vi.fn();
    render(<Demo onClose={onClose} onSelect={onSelect} />);
    await to("{ArrowDown}{ArrowRight}{End}{ArrowRight}{Enter}");
    expect(onSelect).toHaveBeenCalledExactlyOnceWith("psi");
    expect(onClose).toHaveBeenCalledExactlyOnceWith("item-select");
    const trigger = screen.getByRole("button", { name: "Actions" });
    expect(trigger).toHaveFocus();
    await userEvent.click(trigger);
    expect(isOpen("Move to")).toBe(false);
    expect(isOpen("Projects")).toBe(false);
  });

  it("Tab in it reports one dismissal", async () => {
    const onClose = vi.fn();
    render(<Demo onClose={onClose} />);
    await to("{ArrowDown}{ArrowRight}");
    fireEvent.keyDown(item("Inbox"), { key: "Tab" });
    expect(onClose).toHaveBeenCalledExactlyOnceWith("tab");
  });

  it("a press opens it and leaves focus on its item; another submenu closes it", async () => {
    render(<Demo />);
    await userEvent.click(item("Move to"));
    expect(isOpen("Move to")).toBe(true);
    expect(item("Move to")).toHaveFocus();
    await userEvent.click(item("Share"));
    expect(isOpen("Move to")).toBe(false);
    expect(isOpen("Share")).toBe(true);
    await to("{ArrowRight}");
    expect(item("By link")).toHaveFocus();
  });

  it("moving on with the keyboard closes one the pointer opened", async () => {
    render(<Demo />);
    await userEvent.click(item("Move to"));
    await to("{ArrowDown}");
    expect(isOpen("Move to")).toBe(false);
    expect(item("Share")).toHaveFocus();
  });

  it("disabled, is reached and does not open", async () => {
    render(<Demo />);
    await to("{End}{ArrowRight}{Enter}");
    await userEvent.click(item("Print"));
    expect(item("Print")).toHaveAttribute("aria-disabled", "true");
    expect(isOpen("Print")).toBe(false);
  });

  it("does not come back by itself after it was disabled while open", async () => {
    const menu = (disabled: boolean) => (
      <Menu open onClose={() => {}} trigger={<Button>View</Button>}>
        <MenuSubmenu label="Columns" disabled={disabled}><MenuItem onSelect={() => {}}>Price</MenuItem></MenuSubmenu>
      </Menu>
    );
    const { rerender } = render(menu(false));
    await to("{ArrowRight}");
    expect(isOpen("Columns")).toBe(true);
    rerender(menu(true));
    expect(isOpen("Columns")).toBe(false);
    rerender(menu(false));
    expect(isOpen("Columns")).toBe(false);
  });

  it("a press puts focus on the item, also where the browser does not (Safari)", () => {
    render(<Demo />);
    fireEvent.click(item("Share"), { detail: 1 });
    expect(item("Share")).toHaveFocus();
  });

  it("a checkbox item in it with closeOnSelect={false} leaves both open", async () => {
    const onClose = vi.fn();
    render(
      <Menu open onClose={onClose} trigger={<Button>View</Button>}>
        <MenuSubmenu label="Columns"><MenuCheckboxItem checked onCheckedChange={() => {}} closeOnSelect={false}>Price</MenuCheckboxItem></MenuSubmenu>
      </Menu>,
    );
    await to("{ArrowRight}{Enter}");
    expect(isOpen("Columns")).toBe(true);
    expect(onClose).not.toHaveBeenCalled();
  });

  describe("on touch", () => {
    it("a press opens it and the next one closes it", () => {
      render(<Demo />);
      const press = () => {
        fireEvent(item("Move to"), Object.assign(new MouseEvent("pointerdown", { bubbles: true }), { pointerType: "touch" }));
        fireEvent.click(item("Move to"), { detail: 1 });
      };
      press();
      expect(isOpen("Move to")).toBe(true);
      press();
      expect(isOpen("Move to")).toBe(false);
    });
  });

  describe("with the pointer resting", () => {
    beforeEach(() => { vi.useFakeTimers(); });
    afterEach(() => { vi.useRealTimers(); });
    const move = (name: string, x = 0, y = 0) =>
      fireEvent(item(name), Object.assign(new MouseEvent("pointermove", { bubbles: true, clientX: x, clientY: y }), { pointerType: "mouse" }));
    const wait = (ms: number) => act(() => { vi.advanceTimersByTime(ms); });

    it("opens after 100ms, and focus stays", () => {
      render(<Demo />);
      move("Move to");
      wait(99);
      expect(isOpen("Move to")).toBe(false);
      wait(1);
      expect(isOpen("Move to")).toBe(true);
      expect(item("Rename")).toHaveFocus();
    });

    it("another item closes it; passing over one does not open it", () => {
      render(<Demo />);
      vi.spyOn(submenu("Move to"), "getBoundingClientRect").mockReturnValue({ left: 200, right: 400, top: 100, bottom: 400 } as DOMRect);
      move("Move to", 100, 110);
      wait(100);
      move("Rename", 100, 80);
      expect(isOpen("Move to")).toBe(false);
      move("Share");
      wait(50);
      move("Rename");
      wait(200);
      expect(isOpen("Share")).toBe(false);
    });

    it("the way into it leads over other items, for 300ms", () => {
      render(<Demo />);
      vi.spyOn(submenu("Move to"), "getBoundingClientRect").mockReturnValue({ left: 200, right: 400, top: 100, bottom: 400 } as DOMRect);
      move("Move to", 100, 110);
      wait(100);
      move("Share", 130, 150);
      expect(isOpen("Move to")).toBe(true);
      wait(200);
      move("Share", 160, 180);
      expect(isOpen("Move to")).toBe(true);
      wait(99);
      expect(isOpen("Move to")).toBe(true);
      wait(1);
      expect(isOpen("Move to")).toBe(false);
      // It rests on an item with a submenu of its own.
      wait(100);
      expect(isOpen("Share")).toBe(true);
    });

    it("once in it, the items passed on the way are forgotten", () => {
      render(<Demo />);
      vi.spyOn(submenu("Move to"), "getBoundingClientRect").mockReturnValue({ left: 200, right: 400, top: 100, bottom: 400 } as DOMRect);
      move("Move to", 100, 110);
      wait(100);
      move("Share", 130, 150);
      move("Later", 220, 200);
      wait(1000);
      expect(isOpen("Move to")).toBe(true);
    });
  });
});
