// packages/react/src/Dialog/DialogOutsideClose.test.tsx
// D149: Escape is handled on keydown, so the browser never makes a close
// request of its own; a close Dialog did not make is reported and re-synced.
import { createRef, useRef, useState } from "react";
import type { KeyboardEvent, ReactNode } from "react";
import { afterEach, describe, it, expect, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Dialog } from "./Dialog.js";
import type { DialogCloseReason } from "./Dialog.js";
import { Menu } from "../Menu/Menu.js";
import { MenuItem } from "../Menu/MenuItem.js";

afterEach(() => vi.restoreAllMocks());

/** Lets the stand-in's setTimeout(…, 0) `close` event, and Dialog's own timer, run. */
const nextTask = () => act(() => new Promise((resolve) => setTimeout(resolve, 0)));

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

function Controlled({
  onClose,
  ignore = false,
  children,
}: {
  onClose: (reason: DialogCloseReason) => void;
  ignore?: boolean;
  children?: ReactNode;
}) {
  const [open, setOpen] = useState(true);
  const ref = useRef<HTMLDialogElement>(null);
  const focusMe = useRef<HTMLButtonElement>(null);
  return (
    <Dialog
      ref={ref}
      open={open}
      title="T"
      initialFocus={focusMe}
      onClose={(reason) => {
        onClose(reason);
        if (!ignore) setOpen(false);
      }}
    >
      <button ref={focusMe}>Focus me</button>
      {children}
    </Dialog>
  );
}

const dialogEl = () => document.querySelector("dialog")!;

describe("Dialog: a close it did not make (D149)", () => {
  it("reports a <form method=dialog> submit as form, with returnValue on the ref", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    const ref = createRef<HTMLDialogElement>();
    render(
      <Dialog ref={ref} open onClose={onClose} title="T">
        <form method="dialog">
          <button value="confirm">Confirm</button>
        </form>
      </Dialog>,
    );
    await user.click(screen.getByRole("button", { name: "Confirm" }));
    await nextTask();
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledWith("form");
    expect(ref.current!.returnValue).toBe("confirm");
  });

  it("reports a formMethod=dialog submitter in a post form as form", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    render(
      <Dialog open onClose={onClose} title="T">
        <form method="post">
          <button formMethod="dialog" value="later">Later</button>
        </form>
      </Dialog>,
    );
    await user.click(screen.getByRole("button", { name: "Later" }));
    await nextTask();
    expect(onClose).toHaveBeenCalledWith("form");
  });

  it("does not count a cancelled dialog-method submit, so a later close() is external", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    const ref = createRef<HTMLDialogElement>();
    render(
      <Dialog ref={ref} open onClose={onClose} title="T">
        <form method="dialog" onSubmit={(e) => e.preventDefault()}>
          <button>Stay</button>
        </form>
      </Dialog>,
    );
    await user.click(screen.getByRole("button", { name: "Stay" }));
    await nextTask();
    expect(onClose).not.toHaveBeenCalled();
    act(() => ref.current!.close());
    await nextTask();
    expect(onClose).toHaveBeenCalledWith("external");
  });

  it("reports code calling close() as external", async () => {
    const onClose = vi.fn();
    const ref = createRef<HTMLDialogElement>();
    render(<Dialog ref={ref} open onClose={onClose} title="T">Body</Dialog>);
    act(() => ref.current!.close());
    await nextTask();
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledWith("external");
  });

  it("reopens, with initialFocus, when the consumer keeps open={true}", async () => {
    const onClose = vi.fn();
    render(<Controlled onClose={onClose} ignore />);
    act(() => dialogEl().close());
    await nextTask();
    await waitFor(() => expect(dialogEl().open).toBe(true));
    expect(onClose).toHaveBeenCalledWith("external");
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Focus me" }));
    expect(document.body.style.overflow).toBe("hidden");
  });

  it("stays closed, and unlocks the page, when the consumer flips open", async () => {
    const onClose = vi.fn();
    render(<Controlled onClose={onClose} />);
    act(() => dialogEl().close());
    await nextTask();
    await nextTask();
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(dialogEl().open).toBe(false);
    expect(document.body.style.overflow).toBe("");
  });

  it("stays quiet on its own controlled close", async () => {
    const onClose = vi.fn();
    const { rerender } = render(<Dialog open onClose={onClose} title="T">Body</Dialog>);
    rerender(<Dialog open={false} onClose={onClose} title="T">Body</Dialog>);
    await nextTask();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("stays quiet when removed while open (D136)", async () => {
    const onClose = vi.fn();
    const { rerender } = render(
      <div>
        <Dialog open onClose={onClose} title="T">Body</Dialog>
      </div>,
    );
    rerender(<div />);
    await nextTask();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("stays quiet when reopened before its own close event arrives", async () => {
    const onClose = vi.fn();
    const { rerender } = render(<Dialog open onClose={onClose} title="T">Body</Dialog>);
    rerender(<Dialog open={false} onClose={onClose} title="T">Body</Dialog>);
    rerender(<Dialog open onClose={onClose} title="T">Body</Dialog>);
    await nextTask();
    expect(onClose).not.toHaveBeenCalled();
    expect(dialogEl().open).toBe(true);
  });

  // jsdom may not let a named control clobber form.method, so this guards
  // only against the listener throwing; the fix reads the attribute.
  it("still reports form when the form has a control named method", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    render(
      <Dialog open onClose={onClose} title="T">
        <form method="dialog">
          <input name="method" defaultValue="x" />
          <button value="go">Go</button>
        </form>
      </Dialog>,
    );
    await user.click(screen.getByRole("button", { name: "Go" }));
    await nextTask();
    expect(onClose).toHaveBeenCalledWith("form");
  });
});
