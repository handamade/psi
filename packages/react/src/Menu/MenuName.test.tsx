import type { ComponentProps, ReactElement } from "react";
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { Menu } from "./Menu.js";
import type { MenuProps } from "./Menu.js";
import { MenuItem } from "./MenuItem.js";
import { Button } from "../Button/Button.js";
import { IconButton } from "../IconButton/IconButton.js";
import { Tooltip } from "../Tooltip/Tooltip.js";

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

  it("leaves a caller's aria-label alone", () => {
    const labelled = show(<Button>Actions</Button>, { "aria-label": "Row actions" });
    expect(labelled).toHaveAccessibleName("Row actions");
    expect(labelled).not.toHaveAttribute("aria-labelledby");
  });

  it("takes a caller's aria-labelledby over the trigger", () => {
    render(<h2 id="title">Invoices</h2>);
    expect(show(<Button>Actions</Button>, { "aria-labelledby": "title" })).toHaveAccessibleName("Invoices");
  });

  it("does not need the trigger to forward an id: a Tooltip around it still names the menu", () => {
    const menu = show(
      <Tooltip content="More">
        <IconButton aria-label="Row actions"><svg aria-hidden="true" /></IconButton>
      </Tooltip>,
    );
    expect(menu).toHaveAccessibleName("Row actions");
  });

  it("keeps an id the trigger sets inside itself", () => {
    const Account = (props: ComponentProps<typeof Button>) => <Button id="account" {...props}>Account</Button>;
    const menu = show(<Account />);
    expect(screen.getByRole("button", { name: "Account" })).toHaveAttribute("id", "account");
    expect(menu).toHaveAttribute("aria-labelledby", "account");
  });

  it("reads an empty id or aria-labelledby on the trigger as none", () => {
    expect(show(<Button id="" aria-labelledby="">Actions</Button>)).toHaveAccessibleName("Actions");
  });
});
