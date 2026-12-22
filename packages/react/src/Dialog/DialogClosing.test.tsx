// packages/react/src/Dialog/DialogClosing.test.tsx
// D177: what closes a dialog, and where focus goes. The real-browser half is
// apps/storybook/vr/dialog-closing.interaction.spec.ts.
import type { FormEvent } from "react";
import { afterEach, describe, it, expect, vi } from "vitest";
import { Activity, StrictMode, createRef, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Dialog } from "./Dialog.js";
import type { DialogProps } from "./Dialog.js";
import type { FocusReturnEvent } from "../internal/focus/focusReturn.js";
import { Button } from "../Button/Button.js";
import { Menu } from "../Menu/Menu.js";
import { MenuItem } from "../Menu/MenuItem.js";

afterEach(() => vi.restoreAllMocks());

const noop = () => {};

/** Past the two frames, each with a task, that Psi waits for at most (D177).
 * Counted, not timed: a busy machine can take longer than any fixed delay. */
const settle = () =>
  act(async () => {
    for (let i = 0; i < 4; i += 1) {
      await new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));
    }
  });

describe("Dialog: Escape from a node the DOM moved in (D177)", () => {
  /** A control React rendered outside the dialog, moved into it in the DOM, as
   * an editor does. React's event path goes to its React parent, not to the
   * dialog. (A node React did not render is no such case: React finds the
   * nearest DOM ancestor it knows, which is the dialog.) */
  function setup(props: Partial<DialogProps> = {}) {
    const onClose = vi.fn();
    render(
      <>
        <div>
          <button>Editor</button>
        </div>
        <Dialog open onClose={onClose} title="T" {...props}>Body</Dialog>
      </>,
    );
    const editor = screen.getByText("Editor");
    screen.getByRole("dialog").append(editor);
    return { onClose, editor };
  }

  it("is prevented and reports esc once", () => {
    const { onClose, editor } = setup();
    expect(fireEvent.keyDown(editor, { key: "Escape" })).toBe(false);
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledWith("esc");
  });

  it("is still prevented, and not reported, with closeOnEscape off", () => {
    const { onClose, editor } = setup({ closeOnEscape: false });
    expect(fireEvent.keyDown(editor, { key: "Escape" })).toBe(false);
    expect(onClose).not.toHaveBeenCalled();
  });

  it("one that ends an IME composition is left alone", () => {
    const { onClose, editor } = setup();
    expect(fireEvent.keyDown(editor, { key: "Escape", isComposing: true })).toBe(true);
    expect(onClose).not.toHaveBeenCalled();
  });

  it("one whose propagation was stopped at the document is left alone", () => {
    // React rendered into `document` listens on the same node as Psi, where
    // stopPropagation() does not stop a second listener.
    const stop = (e: Event) => e.stopPropagation();
    document.addEventListener("keydown", stop);
    try {
      const { onClose, editor } = setup();
      expect(fireEvent.keyDown(editor, { key: "Escape" })).toBe(true);
      expect(onClose).not.toHaveBeenCalled();
    } finally {
      document.removeEventListener("keydown", stop);
    }
  });

  it("an open Menu inside keeps its Escape", () => {
    const onClose = vi.fn();
    const onMenuClose = vi.fn();
    render(
      <Dialog open onClose={onClose} title="T">
        <Menu open onClose={onMenuClose} trigger={<button>Actions</button>} aria-label="M">
          <MenuItem onSelect={noop}>One</MenuItem>
        </Menu>
      </Dialog>,
    );
    fireEvent.keyDown(screen.getByText("One"), { key: "Escape" });
    expect(onMenuClose).toHaveBeenCalledWith("esc");
    expect(onClose).not.toHaveBeenCalled();
  });
});

describe("Dialog: a backdrop click must begin on the backdrop (D177)", () => {
  it("a press inside released on the backdrop reports nothing", () => {
    const onClose = vi.fn();
    render(<Dialog open onClose={onClose} title="T"><p>Text</p></Dialog>);
    const dialog = screen.getByRole("dialog");
    fireEvent.pointerDown(screen.getByText("Text"));
    // The browser sends this click to the common ancestor.
    fireEvent.click(dialog);
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.pointerDown(dialog);
    fireEvent.click(dialog);
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledWith("backdrop");
  });

  it("sees a press whose propagation a control inside stops", () => {
    const onClose = vi.fn();
    render(
      <Dialog open onClose={onClose} title="T">
        <p onPointerDown={(e) => e.stopPropagation()}>Text</p>
      </Dialog>,
    );
    fireEvent.pointerDown(screen.getByText("Text"));
    fireEvent.click(screen.getByRole("dialog"));
    expect(onClose).not.toHaveBeenCalled();
  });

  it("a click with no press before it reports backdrop, also after an earlier press inside", () => {
    const onClose = vi.fn();
    render(<Dialog open onClose={onClose} title="T"><p>Text</p></Dialog>);
    fireEvent.pointerDown(screen.getByText("Text"));
    fireEvent.click(screen.getByText("Text"));
    fireEvent.click(screen.getByRole("dialog"));
    expect(onClose).toHaveBeenCalledWith("backdrop");
  });
});

describe("Dialog: its own closes (D177)", () => {
  it("where close() fires no event, a later outside close is still reported", async () => {
    vi.spyOn(HTMLDialogElement.prototype, "close").mockImplementation(function (this: HTMLDialogElement) {
      this.removeAttribute("open");
    });
    const onClose = vi.fn();
    const ref = createRef<HTMLDialogElement>();
    render(
      <StrictMode>
        <Dialog ref={ref} open onClose={onClose} title="T">Body</Dialog>
      </StrictMode>,
    );
    await settle();
    act(() => {
      ref.current!.removeAttribute("open");
      ref.current!.dispatchEvent(new Event("close"));
    });
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledWith("external");
  });

  it("a close event that comes after a plain timer is still Psi's own", async () => {
    // Chromium delivers `close` with the next frame, after a setTimeout(0).
    vi.spyOn(HTMLDialogElement.prototype, "close").mockImplementation(function (this: HTMLDialogElement) {
      this.removeAttribute("open");
      requestAnimationFrame(() => this.dispatchEvent(new Event("close")));
    });
    const onClose = vi.fn();
    render(
      <StrictMode>
        <Dialog open onClose={onClose} title="T">Body</Dialog>
      </StrictMode>,
    );
    await settle();
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByRole("dialog")).toHaveAttribute("open");
  });
});

describe("Dialog: nested dialogs opened in one commit (D177)", () => {
  function Nested({ open = true, outer, inner }: {
    open?: boolean;
    outer: Partial<DialogProps>;
    inner: Partial<DialogProps>;
  }) {
    const outerFirst = useRef<HTMLButtonElement>(null);
    const innerFirst = useRef<HTMLButtonElement>(null);
    return (
      <Dialog open={open} onClose={noop} title="Outer" initialFocus={outerFirst} {...outer}>
        <button ref={outerFirst}>OuterButton</button>
        <Dialog open={open} onClose={noop} title="Inner" initialFocus={innerFirst} {...inner}>
          <button ref={innerFirst}>InnerButton</button>
        </Dialog>
      </Dialog>
    );
  }

  it("the inner one is shown last, takes focus and takes Escape, and nothing is reported", async () => {
    const shown: string[] = [];
    vi.spyOn(HTMLDialogElement.prototype, "showModal").mockImplementation(function (this: HTMLDialogElement) {
      this.setAttribute("open", "");
      shown.push(this.querySelector("h2")!.textContent!);
    });
    const outer = { onClose: vi.fn(), onFocusReturn: vi.fn() };
    const inner = { onClose: vi.fn(), onFocusReturn: vi.fn() };
    render(<Nested outer={outer} inner={inner} />);
    expect(shown.at(-1)).toBe("Inner");
    expect(document.activeElement).toBe(screen.getByText("InnerButton"));
    await settle();
    expect(inner.onClose).not.toHaveBeenCalled();
    expect(inner.onFocusReturn).not.toHaveBeenCalled();
    fireEvent.keyDown(document.body, { key: "Escape" });
    expect(inner.onClose).toHaveBeenCalledWith("esc");
    expect(outer.onClose).not.toHaveBeenCalled();
  });

  it("removed together, the inner one closes first and each reports unmount", () => {
    const closed: string[] = [];
    vi.spyOn(HTMLDialogElement.prototype, "close").mockImplementation(function (this: HTMLDialogElement) {
      this.removeAttribute("open");
      closed.push(this.querySelector("h2")!.textContent!);
    });
    const inner = { onFocusReturn: vi.fn() };
    const { rerender } = render(<Nested outer={{}} inner={inner} />);
    closed.length = 0;
    rerender(<></>);
    expect(closed).toEqual(["Inner", "Outer"]);
    expect(inner.onFocusReturn.mock.calls.map(([e]) => (e as FocusReturnEvent).reason)).toEqual(["unmount"]);
  });
});

describe("Dialog: hidden and shown again (D177)", () => {
  it("a dialog moved inside in the DOM, but rendered elsewhere in React, comes back too", async () => {
    const host = document.createElement("div");
    const ui = (mode: "visible" | "hidden") => (
      <>
        <Activity mode={mode}>
          <Dialog open onClose={noop} title="Outer">
            <div ref={(node) => void node?.append(host)} />
          </Dialog>
        </Activity>
        {createPortal(<Dialog open onClose={noop} title="Inner">x</Dialog>, host)}
      </>
    );
    const dialogs = () => [...document.querySelectorAll("dialog")].map((d) => d.open);
    const { rerender } = render(ui("visible"));
    expect(dialogs()).toEqual([true, true]);
    rerender(ui("hidden"));
    await settle();
    expect(dialogs()).toEqual([false, false]);
    rerender(ui("visible"));
    await settle();
    expect(dialogs()).toEqual([true, true]);
  });
});

describe("Dialog: an outer dialog removed and mounted again (D177)", () => {
  function setup() {
    const host = document.createElement("div");
    const page = (outer: "open" | "closed" | "none", inner = true) => (
      <>
        {outer !== "none" && (
          <Dialog open={outer === "open"} onClose={noop} title="Outer">
            <div ref={(node) => void node?.append(host)} />
          </Dialog>
        )}
        {createPortal(<Dialog open={inner} onClose={noop} title="Inner">x</Dialog>, host)}
      </>
    );
    const isOpen = (title: string) =>
      [...document.querySelectorAll("dialog")].find((d) => d.querySelector("h2")?.textContent === title)?.open;
    return { page, isOpen };
  }

  it("brings back a dialog inside it that another part of the app renders", async () => {
    const { page, isOpen } = setup();
    const { rerender } = render(page("open"));
    expect(isOpen("Inner")).toBe(true);
    rerender(page("none"));
    await settle();
    rerender(page("open"));
    await settle();
    expect(isOpen("Outer")).toBe(true);
    expect(isOpen("Inner")).toBe(true);
  });

  it("waits until the outer one opens", async () => {
    const { page, isOpen } = setup();
    const { rerender } = render(page("open"));
    rerender(page("none"));
    rerender(page("closed"));
    await settle();
    expect(isOpen("Inner")).toBe(false);
    rerender(page("open"));
    await settle();
    expect(isOpen("Inner")).toBe(true);
  });

  it("leaves it closed when its own `open` turned false meanwhile", async () => {
    const { page, isOpen } = setup();
    const { rerender } = render(page("open"));
    rerender(page("none"));
    rerender(page("none", false));
    rerender(page("open", false));
    await settle();
    expect(isOpen("Outer")).toBe(true);
    expect(isOpen("Inner")).toBe(false);
  });
});

describe("Dialog: the focus rescue is reported (D177)", () => {
  type Handler = NonNullable<DialogProps["onFocusReturn"]>;

  function Harness({ onFocusReturn, initial = true, onGone }: {
    onFocusReturn?: Handler;
    initial?: boolean;
    onGone?: () => void;
  }) {
    const [gone, setGone] = useState(false);
    const cancel = useRef<HTMLButtonElement>(null);
    useEffect(() => {
      if (gone) onGone?.();
    }, [gone, onGone]);
    return (
      <Dialog open onClose={noop} title="T" initialFocus={initial ? cancel : undefined} onFocusReturn={onFocusReturn}>
        <button>Other</button>
        <button ref={cancel}>Cancel</button>
        {!gone && <button onClick={() => setGone(true)}>Delete</button>}
      </Dialog>
    );
  }

  const remove = () => {
    const del = screen.getByText("Delete");
    act(() => del.focus());
    fireEvent.click(del);
  };

  it("with reason rescue and the target, before the move", async () => {
    const seen: Array<{ reason: string; target: Element | null; active: Element | null }> = [];
    render(
      <Harness
        onFocusReturn={(e) => seen.push({ reason: e.reason, target: e.target, active: document.activeElement })}
      />,
    );
    remove();
    await waitFor(() => expect(document.activeElement).toBe(screen.getByText("Cancel")));
    expect(seen).toEqual([{ reason: "rescue", target: screen.getByText("Cancel"), active: document.body }]);
  });

  it("without initialFocus the target is the dialog", async () => {
    const onFocusReturn = vi.fn();
    render(<Harness initial={false} onFocusReturn={onFocusReturn} />);
    remove();
    await waitFor(() => expect(onFocusReturn).toHaveBeenCalledTimes(1));
    expect(onFocusReturn.mock.calls[0][0].target).toBe(screen.getByRole("dialog"));
  });

  it("focusing another element in the handler takes over", async () => {
    render(<Harness onFocusReturn={() => screen.getByText("Other").focus()} />);
    remove();
    await settle();
    expect(document.activeElement).toBe(screen.getByText("Other"));
  });

  it("preventDefault leaves focus alone", async () => {
    render(<Harness onFocusReturn={(e) => e.preventDefault()} />);
    remove();
    await settle();
    expect(document.activeElement).toBe(document.body);
  });

  it("an app that moves focus from its own effect, a little later, goes first, and nothing is reported", async () => {
    const onFocusReturn = vi.fn();
    const onGone = () => void setTimeout(() => screen.getByText("Other").focus(), 0);
    render(<Harness onFocusReturn={onFocusReturn} onGone={onGone} />);
    const cancelFocused = vi.fn();
    remove();
    screen.getByText("Cancel").addEventListener("focus", cancelFocused);
    await settle();
    expect(document.activeElement).toBe(screen.getByText("Other"));
    expect(cancelFocused).not.toHaveBeenCalled();
    expect(onFocusReturn).not.toHaveBeenCalled();
  });

  it("a dialog that closes before the rescue runs still reports the close", async () => {
    const onFocusReturn = vi.fn();
    const ui = (open: boolean, gone: boolean) => (
      <Dialog open={open} onClose={noop} title="T" onFocusReturn={onFocusReturn}>
        {!gone && <button>Delete</button>}
      </Dialog>
    );
    const { rerender } = render(ui(true, false));
    act(() => screen.getByText("Delete").focus());
    rerender(ui(true, true));
    expect(document.activeElement).toBe(document.body);
    // The observer has seen the removal; the rescue has not run.
    await Promise.resolve();
    await Promise.resolve();
    rerender(ui(false, true));
    expect(onFocusReturn.mock.calls.map(([e]) => (e as FocusReturnEvent).reason)).toEqual(["close"]);
    await settle();
    expect(onFocusReturn).toHaveBeenCalledTimes(1);
  });

  it("a control that lost and regained focus in one task is still rescued later", async () => {
    render(<Harness />);
    const del = screen.getByText("Delete");
    act(() => {
      del.focus();
      // What a re-order does: the browser blurs the moved node, React focuses it.
      del.blur();
      del.focus();
    });
    await settle();
    fireEvent.click(del);
    await waitFor(() => expect(document.activeElement).toBe(screen.getByText("Cancel")));
  });

  it("a control disabled for a moment keeps focus, and nothing is reported", async () => {
    const onFocusReturn = vi.fn();
    render(<Harness onFocusReturn={onFocusReturn} />);
    const other = screen.getByText<HTMLButtonElement>("Other");
    act(() => other.focus());
    other.disabled = true;
    await Promise.resolve();
    await Promise.resolve();
    other.disabled = false;
    // Chromium leaves focus on a control that is disabled and enabled again.
    expect(document.activeElement).toBe(other);
    await settle();
    expect(document.activeElement).toBe(other);
    expect(onFocusReturn).not.toHaveBeenCalled();
  });

  it("a dialog closed from outside during the wait reports no rescue", async () => {
    const onFocusReturn = vi.fn();
    render(<Harness onFocusReturn={onFocusReturn} />);
    remove();
    await Promise.resolve();
    await Promise.resolve();
    // Closed, with its `close` event still to come.
    screen.getByRole("dialog").removeAttribute("open");
    await settle();
    expect(onFocusReturn).not.toHaveBeenCalled();
  });

  it("a rescue interrupted by another dialog runs when that one is gone", async () => {
    const onFocusReturn = vi.fn();
    const ui = (gone: boolean, second: boolean) => (
      <>
        <Dialog open onClose={noop} title="First" initialFocus={() => screen.getByText("Cancel")} onFocusReturn={onFocusReturn}>
          <button>Cancel</button>
          {!gone && <button>Delete</button>}
        </Dialog>
        {second && <Dialog open onClose={noop} title="Second"><button>Ok</button></Dialog>}
      </>
    );
    const { rerender } = render(ui(false, false));
    act(() => screen.getByText("Delete").focus());
    rerender(ui(true, false));
    await Promise.resolve();
    await Promise.resolve();
    rerender(ui(true, true));
    act(() => screen.getByText("Ok").focus());
    await settle();
    expect(onFocusReturn).not.toHaveBeenCalled();
    rerender(ui(true, false));
    await settle();
    expect(document.activeElement).toBe(screen.getByText("Cancel"));
    expect(onFocusReturn.mock.calls.map(([e]) => (e as FocusReturnEvent).reason)).toEqual(["rescue"]);
  });

  it("a control lost in an inner dialog is reported by that dialog alone", async () => {
    const outer = vi.fn();
    const inner = vi.fn();
    function Page() {
      const [innerOpen, setInnerOpen] = useState(false);
      const [gone, setGone] = useState(false);
      return (
        <Dialog open onClose={noop} title="Outer" onFocusReturn={outer}>
          <button onClick={() => setInnerOpen(true)}>OpenInner</button>
          <Dialog open={innerOpen} onClose={noop} title="Inner" onFocusReturn={inner}>
            {!gone && <button onClick={() => setGone(true)}>Gone</button>}
          </Dialog>
        </Dialog>
      );
    }
    render(<Page />);
    fireEvent.click(screen.getByText("OpenInner"));
    act(() => screen.getByText("Gone").focus());
    fireEvent.click(screen.getByText("Gone"));
    await settle();
    expect(inner).toHaveBeenCalledTimes(1);
    expect(outer).not.toHaveBeenCalled();
  });
});

describe("Dialog: initialFocus as a function (D177)", () => {
  it("is called on open, and again at a rescue, so it can answer differently", async () => {
    function Page() {
      const [secret, setSecret] = useState(false);
      const value = useRef<HTMLParagraphElement>(null);
      const name = useRef<HTMLInputElement>(null);
      return (
        <Dialog open onClose={noop} title="New key" initialFocus={() => value.current ?? name.current}>
          {secret ? (
            <p ref={value} tabIndex={-1}>sk_123</p>
          ) : (
            <>
              <input ref={name} aria-label="Name" />
              <button onClick={() => setSecret(true)}>Create</button>
            </>
          )}
        </Dialog>
      );
    }
    render(<Page />);
    expect(document.activeElement).toBe(screen.getByLabelText("Name"));
    act(() => screen.getByText("Create").focus());
    fireEvent.click(screen.getByText("Create"));
    await waitFor(() => expect(document.activeElement).toBe(screen.getByText("sk_123")));
  });

  it("one that returns null leaves focus where the platform put it", () => {
    const initialFocus = vi.fn(() => null);
    const show = vi.spyOn(HTMLDialogElement.prototype, "showModal").mockImplementation(function (this: HTMLDialogElement) {
      this.open = true;
      this.querySelector<HTMLElement>("#platform")!.focus();
    });
    render(<Dialog open onClose={noop} title="T" initialFocus={initialFocus}><button id="platform">A</button></Dialog>);
    expect(show).toHaveBeenCalledTimes(1);
    expect(initialFocus).toHaveBeenCalledTimes(1);
    expect(document.activeElement).toBe(screen.getByText("A"));
  });
});

describe("Dialog: a footer button submits a form in the body (D177)", () => {
  it("through the native form attribute", () => {
    const onSubmit = vi.fn((e: FormEvent) => e.preventDefault());
    render(
      <Dialog
        open
        onClose={noop}
        title="Rename"
        footer={<Button type="submit" form="rename">Save</Button>}
      >
        <form id="rename" onSubmit={onSubmit}>
          <input name="name" defaultValue="Psi" aria-label="Name" />
        </form>
      </Dialog>,
    );
    fireEvent.click(screen.getByText("Save"));
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });
});

describe("Dialog: dismissLabel (D177)", () => {
  it("names the close button, and defaults to Close dialog", () => {
    const { rerender } = render(<Dialog open onClose={noop} title="T">Body</Dialog>);
    expect(screen.getByRole("button", { name: "Close dialog" })).toBeInTheDocument();
    rerender(<Dialog open onClose={noop} title="T" dismissLabel="Dialog schließen">Body</Dialog>);
    expect(screen.getByRole("button", { name: "Dialog schließen" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Close dialog" })).toBeNull();
  });

  it("is not used when closeLabel gives the button visible text", () => {
    render(<Dialog open onClose={noop} title="T" closeLabel="Close" dismissLabel="X">Body</Dialog>);
    expect(screen.getByRole("button", { name: "Close" })).toBeInTheDocument();
  });
});

describe("Dialog opened from a Menu item (D177)", () => {
  it("returns focus to the menu's trigger, which had it when the dialog opened", async () => {
    let openedFrom: Element | null = null;
    vi.spyOn(HTMLDialogElement.prototype, "showModal").mockImplementation(function (this: HTMLDialogElement) {
      openedFrom = document.activeElement;
      this.setAttribute("open", "");
    });
    function Page() {
      const [menu, setMenu] = useState(false);
      const [open, setOpen] = useState(false);
      return (
        <>
          <Menu open={menu} onClose={() => setMenu(false)} trigger={<button onClick={() => setMenu(true)}>Actions</button>} aria-label="M">
            <MenuItem onSelect={() => setOpen(true)}>Delete…</MenuItem>
          </Menu>
          <Dialog open={open} onClose={() => setOpen(false)} title="Delete?">Body</Dialog>
        </>
      );
    }
    render(<Page />);
    fireEvent.click(screen.getByText("Actions"));
    await waitFor(() => expect(document.activeElement).toBe(screen.getByText("Delete…").closest("[role=menuitem]")));
    fireEvent.click(screen.getByText("Delete…"));
    expect(openedFrom).toBe(screen.getByText("Actions"));
  });
});
