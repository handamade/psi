import type { ReactElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { Menu } from "./Menu.js";
import type { MenuProps } from "./Menu.js";
import { MenuItem } from "./MenuItem.js";
import { Button } from "../Button/Button.js";
import { IconButton } from "../IconButton/IconButton.js";

const show = (trigger: ReactElement, props: Partial<MenuProps> = {}) => {
  render(
    <Menu open onClose={() => {}} trigger={trigger as MenuProps["trigger"]} {...props}>
      <MenuItem onSelect={() => {}}>Rename</MenuItem>
    </Menu>,
  );
  const menu = document.querySelector<HTMLElement>("[data-psi-menu]")!;
  // jsdom never opens a popover, and a hidden element computes no name.
  menu.style.display = "block";
  return menu;
};

describe("Menu's name (D179)", () => {
  afterEach(() => vi.restoreAllMocks());

  it("is the trigger's visible label", () => {
    const menu = show(<Button>Project actions</Button>);
    expect(menu).toHaveAccessibleName("Project actions");
    expect(menu).toHaveAttribute("aria-labelledby", screen.getByRole("button", { name: "Project actions" }).id);
  });

  it("is an icon-only trigger's aria-label", () => {
    expect(show(<IconButton aria-label="Actions for Ada"><svg aria-hidden="true" /></IconButton>)).toHaveAccessibleName("Actions for Ada");
  });

  it("uses the trigger's own id, and gives each other trigger one of its own", () => {
    const own = show(<Button id="account">Account</Button>);
    expect(own).toHaveAttribute("aria-labelledby", "account");
    expect(screen.getByRole("button", { name: "Account" })).toHaveAttribute("id", "account");
    render(
      <>
        <Menu open={false} onClose={() => {}} trigger={<Button>One</Button>}>x</Menu>
        <Menu open={false} onClose={() => {}} trigger={<Button>Two</Button>}>x</Menu>
      </>,
    );
    const ids = ["One", "Two"].map((name) => screen.getByRole("button", { name }).id);
    expect(ids[0]).not.toBe("");
    expect(ids[0]).not.toBe(ids[1]);
  });

  it("follows a trigger that is named by other elements", () => {
    render(<span id="row">Ada Lovelace</span>);
    const menu = show(<Button aria-labelledby="row">…</Button>);
    expect(menu).toHaveAccessibleName("Ada Lovelace");
  });

  it("leaves a caller's aria-label or aria-labelledby alone", () => {
    const labelled = show(<Button>Actions</Button>, { "aria-label": "Row actions" });
    expect(labelled).toHaveAccessibleName("Row actions");
    expect(labelled).not.toHaveAttribute("aria-labelledby");
  });

  it("takes a caller's aria-labelledby over the trigger", () => {
    render(<h2 id="title">Invoices</h2>);
    expect(show(<Button>Actions</Button>, { "aria-labelledby": "title" })).toHaveAccessibleName("Invoices");
  });

  it("warns when the trigger drops the id, so the menu has no name", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const Deaf = () => <button type="button">Actions</button>;
    show(<Deaf />);
    expect(warn).toHaveBeenCalledOnce();
    expect(String(warn.mock.calls[0]![0])).toMatch(/^Psi Menu: the menu has no accessible name/);
  });

  it("does not warn when it has a name, or while it is closed", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const Deaf = () => <button type="button">Actions</button>;
    show(<Button>Actions</Button>);
    show(<Deaf />, { "aria-label": "Actions" });
    show(<Deaf />, { open: false });
    expect(warn).not.toHaveBeenCalled();
  });
});
