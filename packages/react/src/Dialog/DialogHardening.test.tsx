// packages/react/src/Dialog/DialogHardening.test.tsx
// D152: Dialog edge cases found by D149's reviews.
import { afterEach, describe, it, expect, vi } from "vitest";
import { Activity, Suspense, createRef, use, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Dialog } from "./Dialog.js";
import { Menu } from "../Menu/Menu.js";
import { MenuItem } from "../Menu/MenuItem.js";

afterEach(() => vi.restoreAllMocks());

const noop = () => {};

/** Lets the stand-in's setTimeout(…, 0) `close` event run. */
const nextTask = () => act(() => new Promise((resolve) => setTimeout(resolve, 0)));

describe("Dialog: one counted scroll lock (D152)", () => {
  it("nested dialogs removed in one commit leave the page scrollable", () => {
    const { rerender } = render(
      <Dialog open onClose={noop} title="Outer">
        <Dialog open onClose={noop} title="Inner">
          Body
        </Dialog>
      </Dialog>,
    );
    expect(document.body.style.overflow).toBe("hidden");
    rerender(<></>);
    expect(document.body.style.overflow).toBe("");
  });

  it("sibling dialogs removed in one commit leave the page scrollable", () => {
    const { rerender } = render(
      <>
        <Dialog open onClose={noop} title="A">a</Dialog>
        <Dialog open onClose={noop} title="B">b</Dialog>
      </>,
    );
    expect(document.body.style.overflow).toBe("hidden");
    rerender(<></>);
    expect(document.body.style.overflow).toBe("");
  });

  it("one dialog closing keeps the lock while another is open", () => {
    const { rerender } = render(
      <>
        <Dialog open onClose={noop} title="A">a</Dialog>
        <Dialog open onClose={noop} title="B">b</Dialog>
      </>,
    );
    rerender(
      <>
        <Dialog open={false} onClose={noop} title="A">a</Dialog>
        <Dialog open onClose={noop} title="B">b</Dialog>
      </>,
    );
    expect(document.body.style.overflow).toBe("hidden");
  });
});

describe("Dialog: the body-Escape goes to the topmost dialog still open (D152)", () => {
  it("a top dialog closed from outside does not block the one below", async () => {
    const lower = vi.fn();
    const upper = vi.fn();
    const upperRef = createRef<HTMLDialogElement>();
    render(
      <>
        <Dialog open onClose={lower} title="Lower">a</Dialog>
        <Dialog ref={upperRef} open onClose={upper} title="Upper">b</Dialog>
      </>,
    );
    act(() => upperRef.current!.close());
    // Before its `close` event: the closed dialog is still last in the old stack.
    const notPrevented = fireEvent.keyDown(document.body, { key: "Escape" });
    expect(notPrevented).toBe(false);
    expect(lower).toHaveBeenCalledWith("esc");
    await nextTask();
    expect(upper).toHaveBeenCalledWith("external");
  });
});

describe("Dialog: Activity keeps the own-close count right (D152)", () => {
  it("after hide and show, a genuine outside close is still reported", async () => {
    const onClose = vi.fn();
    const ref = createRef<HTMLDialogElement>();
    const ui = (mode: "visible" | "hidden") => (
      <Activity mode={mode}>
        <Dialog ref={ref} open onClose={onClose} title="T">Body</Dialog>
      </Activity>
    );
    const { rerender } = render(ui("visible"));
    rerender(ui("hidden"));
    await nextTask();
    rerender(ui("visible"));
    await nextTask();
    const el = document.querySelector("dialog")!;
    expect(el.open).toBe(true);
    act(() => el.close());
    await nextTask();
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledWith("external");
  });
});

describe("Dialog: a Suspense reveal reopens it (D152)", () => {
  function Child({ promise }: { promise: Promise<string> | null }) {
    return <span>{promise ? use(promise) : "ready"}</span>;
  }

  it("closes while the fallback shows, then reopens with initialFocus", async () => {
    const cancel = createRef<HTMLButtonElement>();
    const ui = (promise: Promise<string> | null) => (
      <Suspense fallback={<p>Loading</p>}>
        <Dialog open onClose={noop} title="T" initialFocus={cancel}>
          <button ref={cancel}>Cancel</button>
          <Child promise={promise} />
        </Dialog>
      </Suspense>
    );
    const { rerender } = render(ui(null));
    const el = document.querySelector("dialog")!;
    expect(el.open).toBe(true);

    let resolve!: (v: string) => void;
    const pending = new Promise<string>((r) => {
      resolve = r;
    });
    await act(async () => {
      rerender(ui(pending));
    });
    expect(screen.getByText("Loading")).toBeInTheDocument();
    expect(el.open).toBe(false);
    expect(document.body.style.overflow).toBe("");

    await act(async () => {
      resolve("done");
      await pending;
    });
    expect(screen.getByText("done")).toBeInTheDocument();
    expect(el.open).toBe(true);
    expect(document.activeElement).toBe(cancel.current);
    expect(document.body.style.overflow).toBe("hidden");
  });
});

describe("Dialog: an open native popover inside takes Escape (D152)", () => {
  function fakeOpenPopover() {
    const real = Element.prototype.querySelectorAll;
    vi.spyOn(Element.prototype, "querySelectorAll").mockImplementation(function (this: Element, sel: string) {
      if (sel === ":popover-open") return Array.from(this.querySelectorAll("[popover]")) as never;
      return real.call(this, sel);
    });
  }

  it("leaves Escape on a control inside alone and reports nothing", () => {
    fakeOpenPopover();
    const onClose = vi.fn();
    render(
      <Dialog open onClose={onClose} title="T">
        <div popover="auto">
          <button>In popover</button>
        </div>
      </Dialog>,
    );
    const notPrevented = fireEvent.keyDown(screen.getByText("In popover"), { key: "Escape" });
    expect(notPrevented).toBe(true);
    expect(onClose).not.toHaveBeenCalled();
  });

  it("leaves an Escape on <body> alone too", () => {
    fakeOpenPopover();
    const onClose = vi.fn();
    render(
      <Dialog open onClose={onClose} title="T">
        <div popover="">x</div>
      </Dialog>,
    );
    expect(fireEvent.keyDown(document.body, { key: "Escape" })).toBe(true);
    expect(onClose).not.toHaveBeenCalled();
  });

  it("ignores the browser's own close request for that key, and not a later one (D218)", async () => {
    fakeOpenPopover();
    const onClose = vi.fn();
    const onCancel = vi.fn();
    render(
      <Dialog open onClose={onClose} onCancel={onCancel} title="T">
        <div popover="auto">
          <button>In popover</button>
        </div>
      </Dialog>,
    );
    // Safari closes the popover and sends the dialog `cancel` before the keyup.
    const cancel = () =>
      fireEvent(screen.getByRole("dialog", { hidden: true }), new Event("cancel", { cancelable: true }));
    fireEvent.keyDown(screen.getByText("In popover"), { key: "Escape" });
    await nextTask();
    expect(cancel()).toBe(false);
    expect(onClose).not.toHaveBeenCalled();
    expect(onCancel).not.toHaveBeenCalled();
  });

  // WebKit queues `cancel` and then the popover's `toggle`, and on a busy page the
  // key is released before both (D227).
  it.each([
    ["the popover has told that it closed", (pop: HTMLElement) => {
      fireEvent(pop, Object.assign(new Event("toggle"), { newState: "closed" }));
    }],
    ["another key", (pop: HTMLElement) => void fireEvent.keyDown(pop, { key: "a" })],
    ["a press", () => void fireEvent.pointerDown(document.body)],
  ])("ignores that request also after the key is released, until %s (D227)", (_until, then) => {
    fakeOpenPopover();
    const onClose = vi.fn();
    render(
      <Dialog open onClose={onClose} title="T">
        <div popover="auto" data-testid="pop"><button>In popover</button></div>
      </Dialog>,
    );
    const pop = screen.getByTestId("pop");
    const cancel = () =>
      fireEvent(screen.getByRole("dialog", { hidden: true }), new Event("cancel", { cancelable: true }));
    const escape = () => {
      fireEvent.keyDown(pop, { key: "Escape" });
      fireEvent.keyUp(pop, { key: "Escape" });
    };
    escape();
    // Not the popover's own opening, told late.
    fireEvent(pop, Object.assign(new Event("toggle"), { newState: "open" }));
    expect(cancel()).toBe(false);
    expect(onClose).not.toHaveBeenCalled();
    // One request for one key.
    cancel();
    expect(onClose).toHaveBeenCalledTimes(1);
    escape();
    then(pop);
    cancel();
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it("hears that the popover closed in a shadow root too (D227)", () => {
    fakeOpenPopover();
    const onClose = vi.fn();
    const root = document.body.appendChild(document.createElement("div")).attachShadow({ mode: "open" });
    const { unmount } = render(createPortal(
      <Dialog open onClose={onClose} title="T"><div popover="auto"><button>In popover</button></div></Dialog>,
      root,
    ));
    const pop = root.querySelector("[popover]")!;
    fireEvent.keyDown(pop, { key: "Escape" });
    fireEvent(pop, Object.assign(new Event("toggle"), { newState: "closed" }));
    fireEvent(root.querySelector("dialog")!, new Event("cancel", { cancelable: true }));
    expect(onClose).toHaveBeenCalledTimes(1);
    unmount();
    root.host.remove();
  });

  it("a manual popover leaves Escape with the dialog", () => {
    fakeOpenPopover();
    const onClose = vi.fn();
    render(
      <Dialog open onClose={onClose} title="T">
        <div popover="manual">
          <button>In popover</button>
        </div>
      </Dialog>,
    );
    expect(fireEvent.keyDown(screen.getByText("In popover"), { key: "Escape" })).toBe(false);
    expect(onClose).toHaveBeenCalledWith("esc");
  });
});

describe("Dialog: a consumer's onClick and onCancel are composed (D152)", () => {
  it("onClick runs, and a backdrop click still reports backdrop", () => {
    const onClose = vi.fn();
    const onClick = vi.fn();
    render(<Dialog open onClose={onClose} onClick={onClick} title="T">Body</Dialog>);
    fireEvent.click(screen.getByRole("dialog"));
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledWith("backdrop");
  });

  it("an onClick that prevents the click stops the backdrop report", () => {
    const onClose = vi.fn();
    render(<Dialog open onClose={onClose} onClick={(e) => e.preventDefault()} title="T">Body</Dialog>);
    fireEvent.click(screen.getByRole("dialog"));
    expect(onClose).not.toHaveBeenCalled();
  });

  it("onCancel runs, cancel stays prevented, and esc is reported", () => {
    const onClose = vi.fn();
    const onCancel = vi.fn();
    render(<Dialog open onClose={onClose} onCancel={onCancel} title="T">Body</Dialog>);
    const notPrevented = fireEvent(screen.getByRole("dialog"), new Event("cancel", { cancelable: true }));
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(notPrevented).toBe(false);
    expect(onClose).toHaveBeenCalledWith("esc");
  });

  it("an onCancel that prevents the event stops the report, not the prevention", () => {
    const onClose = vi.fn();
    render(<Dialog open onClose={onClose} onCancel={(e) => e.preventDefault()} title="T">Body</Dialog>);
    const notPrevented = fireEvent(screen.getByRole("dialog"), new Event("cancel", { cancelable: true }));
    expect(notPrevented).toBe(false);
    expect(onClose).not.toHaveBeenCalled();
  });
});

describe("Dialog: focus is rescued when the focused control goes (D152)", () => {
  function Harness({ withInitial, initialIsDelete, mode }: {
    withInitial?: boolean;
    initialIsDelete?: boolean;
    mode: "remove" | "disable" | "remove-and-refocus";
  }) {
    const [gone, setGone] = useState(false);
    const cancel = useRef<HTMLButtonElement>(null);
    const del = useRef<HTMLButtonElement>(null);
    const other = useRef<HTMLButtonElement>(null);
    const initial = withInitial ? (initialIsDelete ? del : cancel) : undefined;
    return (
      <Dialog
        open
        onClose={() => {}}
        title="T"
        initialFocus={initial}
        footer={
          <>
            <button ref={other}>Other</button>
            <button ref={cancel}>Cancel</button>
            {!(gone && mode !== "disable") && (
              <button
                ref={del}
                disabled={gone && mode === "disable"}
                onClick={() => {
                  setGone(true);
                  if (mode === "remove-and-refocus") other.current?.focus();
                }}
              >
                Delete
              </button>
            )}
          </>
        }
      >
        Body
      </Dialog>
    );
  }

  const press = (name: string) => {
    const btn = screen.getByText(name);
    act(() => btn.focus());
    fireEvent.click(btn);
  };

  it("removing it moves focus to initialFocus", async () => {
    render(<Harness withInitial mode="remove" />);
    press("Delete");
    await waitFor(() => expect(document.activeElement).toBe(screen.getByText("Cancel")));
  });

  it("without initialFocus, focus goes to the dialog", async () => {
    render(<Harness mode="remove" />);
    press("Delete");
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole("dialog")));
  });

  it("an initialFocus that was the removed control falls back to the dialog", async () => {
    render(<Harness withInitial initialIsDelete mode="remove" />);
    press("Delete");
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole("dialog")));
  });

  it("disabling it moves focus the same way", async () => {
    render(<Harness withInitial mode="disable" />);
    press("Delete");
    await waitFor(() => expect(document.activeElement).toBe(screen.getByText("Cancel")));
  });

  it("focus the consumer moved before the removal is left alone", async () => {
    render(<Harness withInitial mode="remove-and-refocus" />);
    press("Delete");
    await nextTask();
    expect(document.activeElement).toBe(screen.getByText("Other"));
  });

  it("removing the focused MenuItem of a Menu open inside a Dialog keeps focus in the menu", async () => {
    function MenuHarness() {
      const [items, setItems] = useState(["a", "b", "c"]);
      const [menuOpen, setMenuOpen] = useState(false);
      return (
        <Dialog open onClose={() => {}} title="T">
          <button onClick={() => setMenuOpen(true)}>OpenMenu</button>
          <button onClick={() => setItems((x) => x.slice(1))}>Drop</button>
          <Menu open={menuOpen} onClose={() => {}} trigger={<button>Actions</button>} aria-label="M">
            {items.map((i) => (
              <MenuItem key={i} onSelect={() => {}}>{i}</MenuItem>
            ))}
          </Menu>
        </Dialog>
      );
    }
    render(<MenuHarness />);
    fireEvent.click(screen.getByText("OpenMenu"));
    await waitFor(() => expect(document.activeElement?.textContent).toBe("a"));
    fireEvent.click(screen.getByText("Drop"));
    await waitFor(() => expect(document.activeElement?.textContent).toBe("b"));
    await nextTask();
    expect(document.activeElement?.textContent).toBe("b");
  });

  it("a nested dialog's rescue wins over the outer dialog's", async () => {
    function NestedHarness() {
      const [gone, setGone] = useState(false);
      const outerInitial = useRef<HTMLButtonElement>(null);
      const innerInitial = useRef<HTMLButtonElement>(null);
      return (
        <Dialog open onClose={() => {}} title="Outer" initialFocus={outerInitial}>
          <button ref={outerInitial}>OuterInitial</button>
          <Dialog
            open
            onClose={() => {}}
            title="Inner"
            initialFocus={innerInitial}
            footer={
              <>
                <button ref={innerInitial}>InnerInitial</button>
                {!gone && <button onClick={() => setGone(true)}>InnerDelete</button>}
              </>
            }
          >
            Body
          </Dialog>
        </Dialog>
      );
    }
    render(<NestedHarness />);
    const del = screen.getByText("InnerDelete", { selector: "button" });
    act(() => del.focus());
    fireEvent.click(del);
    await waitFor(() => expect(document.activeElement).toBe(screen.getByText("InnerInitial")));
    await nextTask();
    expect(document.activeElement).toBe(screen.getByText("InnerInitial"));
  });

  it("the dialog takes focus only through tabIndex -1, and a consumer's tabIndex wins", () => {
    const { rerender } = render(<Dialog open onClose={() => {}} title="T">Body</Dialog>);
    expect(screen.getByRole("dialog")).toHaveAttribute("tabindex", "-1");
    rerender(<Dialog open onClose={() => {}} title="T" tabIndex={0}>Body</Dialog>);
    expect(screen.getByRole("dialog")).toHaveAttribute("tabindex", "0");
  });
});
