import { StrictMode, createRef } from "react";
import { afterEach, describe, it, expect, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Dialog } from "./Dialog.js";
import { Button } from "../Button/Button.js";

describe("Dialog", () => {
  it("is closed when open=false and opens via showModal when open=true", () => {
    const { rerender } = render(
      <Dialog open={false} onClose={() => {}} title="T">Body</Dialog>,
    );
    const dialog = document.querySelector("dialog")!;
    expect(dialog.open).toBe(false);
    rerender(<Dialog open onClose={() => {}} title="T">Body</Dialog>);
    expect(dialog.open).toBe(true);
  });

  it("wires aria-labelledby to the rendered title", () => {
    render(<Dialog open onClose={() => {}} title="Delete account?">Body</Dialog>);
    const dialog = screen.getByRole("dialog");
    const heading = screen.getByRole("heading", { name: "Delete account?" });
    expect(dialog).toHaveAttribute("aria-labelledby", heading.id);
  });

  it("Esc (cancel event) calls onClose('esc') and prevents native close", () => {
    const onClose = vi.fn();
    render(<Dialog open onClose={onClose} title="T">Body</Dialog>);
    const dialog = screen.getByRole("dialog");
    fireEvent(dialog, new Event("cancel", { bubbles: false, cancelable: true }));
    expect(onClose).toHaveBeenCalledWith("esc");
    expect(dialog).toHaveAttribute("open"); // still controlled-open until consumer flips
  });

  it("backdrop click (target === dialog element) calls onClose('backdrop')", () => {
    const onClose = vi.fn();
    render(<Dialog open onClose={onClose} title="T">Body</Dialog>);
    fireEvent.click(screen.getByRole("dialog"));
    expect(onClose).toHaveBeenCalledWith("backdrop");
  });

  it("clicks inside the panel do not dismiss", () => {
    const onClose = vi.fn();
    render(<Dialog open onClose={onClose} title="T">Body</Dialog>);
    fireEvent.click(screen.getByText("Body"));
    expect(onClose).not.toHaveBeenCalled();
  });

  it("close button calls onClose('close-button')", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    render(<Dialog open onClose={onClose} title="T">Body</Dialog>);
    await user.click(screen.getByRole("button", { name: "Close dialog" }));
    expect(onClose).toHaveBeenCalledWith("close-button");
  });

  it("dismissible=false renders no close button and swallows Esc + backdrop", () => {
    const onClose = vi.fn();
    render(<Dialog open onClose={onClose} title="T" dismissible={false}>Body</Dialog>);
    expect(screen.queryByRole("button", { name: "Close dialog" })).toBeNull();
    const dialog = screen.getByRole("dialog");
    fireEvent(dialog, new Event("cancel", { bubbles: false, cancelable: true }));
    fireEvent.click(dialog);
    expect(onClose).not.toHaveBeenCalled();
  });

  it("renders the footer slot", () => {
    render(
      <Dialog open onClose={() => {}} title="T" footer={<Button variant="danger">Delete</Button>}>
        Body
      </Dialog>,
    );
    expect(screen.getByRole("button", { name: "Delete" })).toBeInTheDocument();
  });

  it("locks body scroll while open and restores on close", () => {
    const { rerender } = render(<Dialog open onClose={() => {}} title="T">B</Dialog>);
    expect(document.body.style.overflow).toBe("hidden");
    rerender(<Dialog open={false} onClose={() => {}} title="T">B</Dialog>);
    expect(document.body.style.overflow).toBe("");
  });

  it("applies the width class from the 400|560|720 union", () => {
    render(<Dialog open onClose={() => {}} title="T" width={400}>B</Dialog>);
    expect(screen.getByRole("dialog").className).toContain("w400");
  });
});

describe("Dialog placement (D66 — a drawer is a placement, not a component)", () => {
  it("defaults to center", () => {
    render(<Dialog open onClose={() => {}} title="T">Body</Dialog>);
    expect(screen.getByRole("dialog")).toHaveAttribute("data-placement", "center");
  });

  it.each(["center", "inline-start", "inline-end"] as const)(
    "reflects placement %s and applies a distinct class",
    (placement) => {
      render(
        <Dialog open onClose={() => {}} placement={placement} title="T">
          Body
        </Dialog>,
      );
      const dialog = screen.getByRole("dialog");
      expect(dialog).toHaveAttribute("data-placement", placement);
      expect(dialog.className).not.toBe("");
    },
  );

  it("gives each placement a different class so the CSS can differ", () => {
    const classes = (["center", "inline-start", "inline-end"] as const).map((placement) => {
      const { container, unmount } = render(
        <Dialog open onClose={() => {}} placement={placement} title="T">
          Body
        </Dialog>,
      );
      const cls = container.querySelector("dialog")!.className;
      unmount();
      return cls;
    });
    expect(new Set(classes).size).toBe(3);
  });

  it("keeps the dismissal contract under every placement", async () => {
    // The reason plumbing is Dialog's, not the placement's — an edge-pinned
    // panel changes which coordinates are backdrop, never what a backdrop
    // click means.
    for (const placement of ["center", "inline-start", "inline-end"] as const) {
      const onClose = vi.fn();
      const { unmount } = render(
        <Dialog open onClose={onClose} placement={placement} title="T">
          Body
        </Dialog>,
      );
      const dialog = screen.getByRole("dialog");

      fireEvent(dialog, new Event("cancel", { bubbles: false, cancelable: true }));
      expect(onClose, `esc under ${placement}`).toHaveBeenCalledWith("esc");

      fireEvent.click(dialog);
      expect(onClose, `backdrop under ${placement}`).toHaveBeenCalledWith("backdrop");

      await userEvent.click(screen.getByRole("button", { name: "Close dialog" }));
      expect(onClose, `close-button under ${placement}`).toHaveBeenCalledWith("close-button");

      unmount();
    }
  });

  it("still merges className alongside the placement class", () => {
    const { container } = render(
      <Dialog open onClose={() => {}} placement="inline-end" className="custom" title="T">
        Body
      </Dialog>,
    );
    const cls = container.querySelector("dialog")!.className;
    expect(cls).toContain("custom");
    expect(cls.split(" ").length).toBeGreaterThan(1);
  });
});

describe("Dialog initial focus, Escape and the close label (D101)", () => {
  const confirm = (props: Partial<Parameters<typeof Dialog>[0]> = {}, cancelRef = createRef<HTMLButtonElement>()) => (
    <Dialog
      open
      onClose={() => {}}
      title="Delete device?"
      footer={
        <>
          <Button ref={cancelRef}>Cancel</Button>
          <Button variant="danger">Delete</Button>
        </>
      }
      initialFocus={cancelRef}
      {...props}
    >
      This removes the device.
    </Dialog>
  );

  it("focuses the initialFocus element on open", () => {
    const cancelRef = createRef<HTMLButtonElement>();
    render(confirm({}, cancelRef));
    expect(cancelRef.current).not.toBeNull();
    expect(cancelRef.current).toHaveFocus();
  });

  it("focuses it again after a close and a reopen", () => {
    const cancelRef = createRef<HTMLButtonElement>();
    const { rerender } = render(confirm({}, cancelRef));
    rerender(confirm({ open: false }, cancelRef));
    (document.body as HTMLElement).focus();
    rerender(confirm({ open: true }, cancelRef));
    expect(cancelRef.current).toHaveFocus();
  });

  it("dismissible={false} closeOnEscape: Escape cancels, no close button, the backdrop does nothing", () => {
    const onClose = vi.fn();
    render(confirm({ onClose, dismissible: false, closeOnEscape: true }));
    const dialog = screen.getByRole("dialog");
    expect(screen.queryByRole("button", { name: "Close dialog" })).toBeNull();
    fireEvent.click(dialog);
    expect(onClose).not.toHaveBeenCalled();
    fireEvent(dialog, new Event("cancel", { bubbles: false, cancelable: true }));
    expect(onClose).toHaveBeenCalledWith("esc");
    expect(dialog).toHaveAttribute("open");
  });

  it("closeOnEscape={false} on a dismissible dialog: Escape reports nothing, the close button still works", async () => {
    const onClose = vi.fn();
    render(confirm({ onClose, closeOnEscape: false }));
    const dialog = screen.getByRole("dialog");
    const cancel = new Event("cancel", { bubbles: false, cancelable: true });
    fireEvent(dialog, cancel);
    expect(onClose).not.toHaveBeenCalled();
    expect(cancel.defaultPrevented).toBe(true);
    await userEvent.click(screen.getByRole("button", { name: "Close dialog" }));
    expect(onClose).toHaveBeenCalledWith("close-button");
  });

  it("a file input's bubbling cancel is not the dialog's (D158)", () => {
    const onClose = vi.fn();
    render(confirm({ onClose }));
    const cancel = new Event("cancel", { bubbles: true, cancelable: true });
    fireEvent(screen.getAllByRole("button")[0]!, cancel);
    expect(onClose).not.toHaveBeenCalled();
    expect(cancel.defaultPrevented).toBe(false);
  });

  it("closeLabel shows a text close button named by its text", async () => {
    const onClose = vi.fn();
    render(confirm({ onClose, closeLabel: "Close" }));
    const close = screen.getByRole("button", { name: "Close" });
    expect(close).toHaveTextContent("Close");
    expect(screen.queryByRole("button", { name: "Close dialog" })).toBeNull();
    await userEvent.click(close);
    expect(onClose).toHaveBeenCalledWith("close-button");
  });
});

// D136: the platform restores focus to the opener on close() only. A Dialog
// removed while open, as `{open && <Dialog open />}` does on every dismissal,
// must close itself before its element leaves the document.
describe("Dialog: removed while open (D136)", () => {
  it("calls close() on unmount while its element is still connected", () => {
    const seen: boolean[] = [];
    const close = vi
      .spyOn(HTMLDialogElement.prototype, "close")
      .mockImplementation(function (this: HTMLDialogElement) {
        seen.push(this.isConnected);
        this.removeAttribute("open");
      });
    const { unmount } = render(<Dialog open onClose={() => {}} title="T">Body</Dialog>);
    unmount();
    expect(close).toHaveBeenCalledTimes(1);
    expect(seen).toEqual([true]);
    close.mockRestore();
  });

  it("calls close() when a wrapper around it is removed", () => {
    const seen: boolean[] = [];
    const close = vi
      .spyOn(HTMLDialogElement.prototype, "close")
      .mockImplementation(function (this: HTMLDialogElement) {
        seen.push(this.isConnected);
        this.removeAttribute("open");
      });
    const Page = ({ show }: { show: boolean }) => (
      <div>
        {show && (
          <section>
            <Dialog open onClose={() => {}} title="T">Body</Dialog>
          </section>
        )}
      </div>
    );
    const { rerender } = render(<Page show />);
    rerender(<Page show={false} />);
    expect(seen).toEqual([true]);
    close.mockRestore();
  });

  it("does nothing on unmount when it is already closed", () => {
    const close = vi.spyOn(HTMLDialogElement.prototype, "close");
    const { unmount } = render(<Dialog open={false} onClose={() => {}} title="T">Body</Dialog>);
    unmount();
    expect(close).not.toHaveBeenCalled();
    close.mockRestore();
  });

  it("does not report the removal through onClose", () => {
    const onClose = vi.fn();
    const { unmount } = render(<Dialog open onClose={onClose} title="T">Body</Dialog>);
    unmount();
    expect(onClose).not.toHaveBeenCalled();
  });
});

describe("Dialog: description and name (D149)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  it("wires description to aria-describedby, under the title", () => {
    render(
      <Dialog open onClose={() => {}} title="Delete account?" description="This cannot be undone.">
        Body
      </Dialog>,
    );
    const dialog = screen.getByRole("dialog");
    const text = screen.getByText("This cannot be undone.");
    expect(text.tagName).toBe("P");
    expect(dialog).toHaveAttribute("aria-describedby", text.id);
    expect(dialog).toHaveAccessibleDescription("This cannot be undone.");
    // Under the title: the heading and the description share a wrapper.
    expect(text.parentElement).toBe(screen.getByRole("heading", { name: "Delete account?" }).parentElement);
  });

  it("keeps a consumer's aria-describedby after its own id", () => {
    render(
      <>
        <p id="extra">Extra context.</p>
        <Dialog open onClose={() => {}} title="T" description="Own text." aria-describedby="extra">
          Body
        </Dialog>
      </>,
    );
    const own = screen.getByText("Own text.");
    expect(screen.getByRole("dialog")).toHaveAttribute("aria-describedby", `${own.id} extra`);
  });

  it("passes a consumer's aria-describedby alone when there is no description", () => {
    render(
      <Dialog open onClose={() => {}} title="T" aria-describedby="extra">
        Body
      </Dialog>,
    );
    expect(screen.getByRole("dialog")).toHaveAttribute("aria-describedby", "extra");
  });

  it("sets no aria-describedby and no wrapper without either", () => {
    render(<Dialog open onClose={() => {}} title="T">Body</Dialog>);
    const dialog = screen.getByRole("dialog");
    expect(dialog).not.toHaveAttribute("aria-describedby");
    // Today's DOM: the h2 sits directly in the header.
    expect(screen.getByRole("heading", { name: "T" }).parentElement!.className).toContain("header");
  });

  it("warns once in development when the dialog has no name", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { rerender } = render(<Dialog open onClose={() => {}}>Body</Dialog>);
    rerender(<Dialog open onClose={() => {}}>Body again</Dialog>);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledWith(
      "Dialog: no accessible name. Pass a title, or aria-label when the dialog has no visible heading.",
    );
  });

  it.each([
    ["a title", { title: "T" }],
    ["aria-label", { "aria-label": "Quick action" }],
    ["aria-labelledby", { "aria-labelledby": "elsewhere" }],
  ])("does not warn with %s", (_name, props) => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    render(
      <Dialog open onClose={() => {}} {...props}>
        Body
      </Dialog>,
    );
    expect(warn).not.toHaveBeenCalled();
  });

  it("does not warn in production", () => {
    vi.stubEnv("NODE_ENV", "production");
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    render(<Dialog open onClose={() => {}}>Body</Dialog>);
    expect(warn).not.toHaveBeenCalled();
  });

  it("warns once under StrictMode, which runs effects twice", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    render(
      <StrictMode>
        <Dialog open onClose={() => {}}>Body</Dialog>
      </StrictMode>,
    );
    expect(warn).toHaveBeenCalledTimes(1);
  });
});
