// { hidden: true } in the queries: jsdom's stylesheet hides every [popover]
// (see the header of MenuItem.test.tsx).
import { useState } from "react";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Menu } from "./Menu.js";
import { MenuCheckboxItem } from "./MenuCheckboxItem.js";
import { MenuItem } from "./MenuItem.js";
import { MenuRadioGroup } from "./MenuRadioGroup.js";
import { MenuRadioItem } from "./MenuRadioItem.js";
import { Button } from "../Button/Button.js";

const trigger = <Button size={32}>View</Button>;
const radio = (name: string) => screen.getByRole("menuitemradio", { name, hidden: true });
const box = (name: string) => screen.getByRole("menuitemcheckbox", { name, hidden: true });

function modes(calls: string[], value = "light") {
  return (
    <Menu open onClose={(reason) => calls.push(`close ${reason}`)} trigger={trigger}>
      <MenuRadioGroup aria-label="Colour mode" value={value} onValueChange={(v) => calls.push(`value ${v}`)}>
        <MenuRadioItem value="light">Light</MenuRadioItem>
        <MenuRadioItem value="dark">Dark</MenuRadioItem>
        <MenuRadioItem value="system" disabled>System</MenuRadioItem>
      </MenuRadioGroup>
    </Menu>
  );
}

describe("MenuRadioGroup (D193)", () => {
  it("says in development that an item is outside a group", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    render(modes([]));
    expect(warn).not.toHaveBeenCalled();
    render(<Menu open onClose={() => {}} trigger={trigger}><MenuRadioItem value="a">A</MenuRadioItem></Menu>);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("goes inside a MenuRadioGroup"));
    warn.mockRestore();
  });

  it("is a named group of menuitemradio, one of them checked", () => {
    render(modes([]));
    const group = screen.getByRole("group", { name: "Colour mode", hidden: true });
    expect(group).toContainElement(radio("Dark"));
    expect(radio("Light")).toHaveAttribute("aria-checked", "true");
    expect(radio("Dark")).toHaveAttribute("aria-checked", "false");
    expect(radio("System")).toHaveAttribute("aria-disabled", "true");
  });

  it("choosing another value reports it, then asks to close", async () => {
    const calls: string[] = [];
    render(modes(calls));
    await userEvent.click(radio("Dark"));
    expect(calls).toEqual(["value dark", "close item-select"]);
  });

  it("choosing the value it has only asks to close, and a disabled one does nothing", async () => {
    const calls: string[] = [];
    render(modes(calls));
    await userEvent.click(radio("System"));
    expect(calls).toEqual([]);
    await userEvent.click(radio("Light"));
    expect(calls).toEqual(["close item-select"]);
  });

  it("has no tick, and calls nothing, when no value matches", () => {
    render(modes([], "sepia"));
    for (const name of ["Light", "Dark", "System"]) {
      expect(radio(name)).toHaveAttribute("aria-checked", "false");
      expect(radio(name).querySelector("svg")).toBeNull();
    }
  });
});

describe("closeOnSelect (D204)", () => {
  it("a radio item can leave the menu open, and a checkbox item can close it", async () => {
    const calls: string[] = [];
    render(
      <Menu open onClose={(reason) => calls.push(reason)} trigger={trigger}>
        <MenuRadioGroup aria-label="Mode" value="a" onValueChange={(v) => calls.push(v)}>
          <MenuRadioItem value="b" closeOnSelect={false}>Beta</MenuRadioItem>
        </MenuRadioGroup>
        <MenuCheckboxItem checked={false} onCheckedChange={(on) => calls.push(String(on))} closeOnSelect>Grid</MenuCheckboxItem>
      </Menu>,
    );
    await userEvent.click(radio("Beta"));
    expect(calls).toEqual(["b"]);
    await userEvent.click(box("Grid"));
    expect(calls).toEqual(["b", "true", "item-select"]);
  });
});

describe("MenuCheckboxItem (D193)", () => {
  it("reports the other state and leaves the menu open (D204), with focus on the item", async () => {
    const calls: string[] = [];
    function Demo() {
      const [grid, setGrid] = useState(false);
      return (
        <Menu open onClose={(reason) => calls.push(`close ${reason}`)} trigger={trigger}>
          <MenuCheckboxItem checked={grid} onCheckedChange={(next) => { calls.push(`checked ${next}`); setGrid(next); }}>Grid lines</MenuCheckboxItem>
        </Menu>
      );
    }
    render(<Demo />);
    expect(box("Grid lines")).toHaveAttribute("aria-checked", "false");
    await userEvent.click(box("Grid lines"));
    expect(box("Grid lines")).toHaveAttribute("aria-checked", "true");
    await userEvent.click(box("Grid lines"));
    expect(calls).toEqual(["checked true", "checked false"]);
    expect(box("Grid lines")).toHaveFocus();
  });

  it("disabled, does nothing", async () => {
    const onCheckedChange = vi.fn();
    const onClose = vi.fn();
    render(<Menu open onClose={onClose} trigger={trigger}><MenuCheckboxItem disabled checked onCheckedChange={onCheckedChange}>Rulers</MenuCheckboxItem></Menu>);
    await userEvent.click(box("Rulers"));
    expect(onCheckedChange).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });
});

describe("the tick's slot (D193)", () => {
  it("is in every item that can be ticked, hidden, with a tick only when it is", () => {
    render(modes([]));
    for (const [name, ticks] of [["Light", 1], ["Dark", 0]] as const) {
      const slot = radio(name).firstElementChild!;
      expect(slot).toHaveAttribute("aria-hidden", "true");
      expect(slot.querySelectorAll("svg")).toHaveLength(ticks);
    }
  });

  it("the arrows, End and typing reach every kind of item", async () => {
    render(
      <Menu open onClose={() => {}} trigger={trigger}>
        <MenuRadioGroup aria-label="Mode" value="a" onValueChange={() => {}}>
          <MenuRadioItem value="a">Alpha</MenuRadioItem>
          <MenuRadioItem value="b">Beta</MenuRadioItem>
        </MenuRadioGroup>
        <MenuCheckboxItem checked onCheckedChange={() => {}}>Gamma</MenuCheckboxItem>
        <MenuItem onSelect={() => {}}>Delta</MenuItem>
      </Menu>,
    );
    expect(radio("Alpha")).toHaveFocus();
    await userEvent.keyboard("{ArrowDown}");
    expect(radio("Beta")).toHaveFocus();
    await userEvent.keyboard("{ArrowDown}");
    expect(box("Gamma")).toHaveFocus();
    await userEvent.keyboard("{End}");
    expect(screen.getByRole("menuitem", { name: "Delta", hidden: true })).toHaveFocus();
    await userEvent.keyboard("b");
    expect(radio("Beta")).toHaveFocus();
  });

  it("other items make the same room, only in a menu that has a tick slot", () => {
    const css = readFileSync(join(import.meta.dirname, "menu.module.css"), "utf8");
    // The room is a property the menu sets, so a submenu has its own (D204).
    expect(css).toMatch(/\.menu \{\s*--_psi-menu-indent: 0px;/);
    expect(css).toMatch(/\.menu:has\(> \.choice, > :not\(\.submenuBox\) \.choice\)\s*\{\s*--_psi-menu-indent: calc\(16px/);
  });
});
