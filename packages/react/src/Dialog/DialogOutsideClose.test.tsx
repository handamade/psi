// packages/react/src/Dialog/DialogOutsideClose.test.tsx
// D149: Escape is handled on keydown, so the browser never makes a close
// request of its own; a close Dialog did not make is reported and re-synced.
import type { KeyboardEvent } from "react";
import { afterEach, describe, it, expect, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { Dialog } from "./Dialog.js";
import { Menu } from "../Menu/Menu.js";
import { MenuItem } from "../Menu/MenuItem.js";

afterEach(() => vi.restoreAllMocks());

describe("Dialog: Escape on keydown (D149)", () => {
  it("reports esc once and prevents the keydown", () => {
    const onClose = vi.fn();
    render(<Dialog open onClose={onClose} title="T">Body</Dialog>);
    const notPrevented = fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    expect(notPrevented).toBe(false);
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledWith("esc");
  });

  it("prevents Escape and reports nothing when dismissible={false} without closeOnEscape", () => {
    const onClose = vi.fn();
    render(<Dialog open onClose={onClose} title="T" dismissible={false}>Body</Dialog>);
    const notPrevented = fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    expect(notPrevented).toBe(false);
    expect(onClose).not.toHaveBeenCalled();
  });

  it("closeOnEscape gives Escape back to a non-dismissible dialog", () => {
    const onClose = vi.fn();
    render(<Dialog open onClose={onClose} title="T" dismissible={false} closeOnEscape>Body</Dialog>);
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    expect(onClose).toHaveBeenCalledWith("esc");
  });

  it("leaves alone an Escape that a control inside already prevented", () => {
    const onClose = vi.fn();
    render(
      <Dialog open onClose={onClose} title="T">
        <input aria-label="Inner" onKeyDown={(e) => e.key === "Escape" && e.preventDefault()} />
      </Dialog>,
    );
    fireEvent.keyDown(screen.getByLabelText("Inner"), { key: "Escape" });
    expect(onClose).not.toHaveBeenCalled();
  });

  it("leaves the Escape to an open Menu inside it", () => {
    const onDialogClose = vi.fn();
    const onMenuClose = vi.fn();
    render(
      <Dialog open onClose={onDialogClose} title="T">
        <Menu open onClose={onMenuClose} trigger={<button>Actions</button>} aria-label="Actions menu">
          <MenuItem onSelect={() => {}}>Edit</MenuItem>
        </Menu>
      </Dialog>,
    );
    // hidden: jsdom's default stylesheet hides the popover (see Menu.test.tsx).
    fireEvent.keyDown(screen.getByRole("menu", { hidden: true }), { key: "Escape" });
    expect(onMenuClose).toHaveBeenCalledWith("esc");
    expect(onDialogClose).not.toHaveBeenCalled();
  });

  it("runs the consumer's onKeyDown first and honours its preventDefault", () => {
    const onClose = vi.fn();
    const onKeyDown = vi.fn((e: KeyboardEvent) => e.preventDefault());
    render(<Dialog open onClose={onClose} title="T" onKeyDown={onKeyDown}>Body</Dialog>);
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    expect(onKeyDown).toHaveBeenCalledTimes(1);
    expect(onClose).not.toHaveBeenCalled();
  });

  it("ignores keys other than Escape", () => {
    const onClose = vi.fn();
    render(<Dialog open onClose={onClose} title="T">Body</Dialog>);
    expect(fireEvent.keyDown(screen.getByRole("dialog"), { key: "Enter" })).toBe(true);
    expect(onClose).not.toHaveBeenCalled();
  });
});
