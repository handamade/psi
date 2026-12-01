// packages/react/src/Dialog/DialogHardening.test.tsx
// D152: Dialog edge cases found by D149's reviews.
import { afterEach, describe, it, expect, vi } from "vitest";
import { Activity, Suspense, createRef, use } from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { Dialog } from "./Dialog.js";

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
