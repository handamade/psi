import { Activity, useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { Dialog } from "./Dialog.js";
import { Button } from "../Button/Button.js";

/** D201. jsdom has no layout: what stays in view, the lines and the closing
 * animation are in apps/storybook/vr/dialog-scroll.interaction.spec.ts and
 * dialog-exit.interaction.spec.ts. */

const noop = () => {};

/** Every element is 900px tall and shows 300. */
function overflow() {
  vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(900);
  vi.spyOn(Element.prototype, "scrollHeight", "get").mockReturnValue(900);
  vi.spyOn(Element.prototype, "clientHeight", "get").mockReturnValue(300);
}

afterEach(() => vi.restoreAllMocks());

describe("Dialog's body (D201)", () => {
  it("holds the children between the header and the footer", () => {
    render(
      <Dialog open onClose={noop} title="Terms" footer={<Button>Accept</Button>}>
        <p>First</p>
        <p>Second</p>
      </Dialog>,
    );
    const panel = screen.getByRole("dialog").firstElementChild!;
    expect(panel.children).toHaveLength(3);
    const [header, frame, footer] = Array.from(panel.children);
    expect(header).toContainElement(screen.getByRole("heading"));
    expect(footer).toContainElement(screen.getByRole("button", { name: "Accept" }));
    const content = screen.getByText("First").parentElement!;
    expect(frame).toContainElement(content);
    expect(content).toContainElement(screen.getByText("Second"));
  });

  it.each([[undefined], [null], [false], [""]])("draws no body for %s", (children) => {
    render(<Dialog open onClose={noop} title="T">{children}</Dialog>);
    expect(screen.getByRole("dialog").firstElementChild!.children).toHaveLength(1);
  });

  it("is no tab stop and has no role while it fits", () => {
    render(<Dialog open onClose={noop} title="T"><p>Short</p></Dialog>);
    expect(screen.queryByRole("group")).toBeNull();
    expect(screen.getByRole("dialog").querySelector("[tabindex='0']")).toBeNull();
  });

  it("is a tab stop with the title's name while it scrolls", () => {
    overflow();
    render(<Dialog open onClose={noop} title="Terms"><p>Long</p></Dialog>);
    expect(screen.getByRole("group", { name: "Terms" })).toHaveAttribute("tabindex", "0");
  });

  it("takes the name the app gave the dialog", () => {
    overflow();
    const { rerender } = render(<Dialog open onClose={noop} aria-label="Quick action"><p>Long</p></Dialog>);
    expect(screen.getByRole("group", { name: "Quick action" })).toBeInTheDocument();
    rerender(
      <Dialog open onClose={noop} title="Terms" aria-labelledby="mine">
        <h3 id="mine">Mine</h3>
      </Dialog>,
    );
    expect(screen.getByRole("group", { name: "Mine" })).toBeInTheDocument();
  });

  it("stays a tab stop while it holds focus, after its content got short", () => {
    overflow();
    render(<Dialog open onClose={noop} title="Terms"><p>Long</p></Dialog>);
    const body = screen.getByRole("group");
    act(() => body.focus());
    vi.spyOn(Element.prototype, "clientHeight", "get").mockReturnValue(900);
    fireEvent.scroll(body);
    expect(body).toHaveAttribute("tabindex", "0");
    act(() => body.blur());
    expect(body).not.toHaveAttribute("tabindex");
  });
});

describe("Dialog's widths (D201)", () => {
  it.each([400, 560, 720, 960, 1200] as const)("takes %i", (width) => {
    render(<Dialog open onClose={noop} title="T" width={width}>B</Dialog>);
    expect(screen.getByRole("dialog").className).toContain(`w${width}`);
  });
});

describe("Dialog's marks for the stylesheet (D201)", () => {
  const STILL = "data-psi-still";

  it("does not scroll while showModal() picks what to focus, and does after", () => {
    const seen: boolean[] = [];
    const show = vi.spyOn(HTMLDialogElement.prototype, "showModal").mockImplementation(function (
      this: HTMLDialogElement,
    ) {
      seen.push(this.hasAttribute("data-psi-opening"));
      this.setAttribute("open", "");
    });
    render(<Dialog open onClose={noop} title="T">B</Dialog>);
    expect(show).toHaveBeenCalled();
    expect(seen).toEqual([true]);
    expect(screen.getByRole("dialog")).not.toHaveAttribute("data-psi-opening");
  });

  it("is no tab stop while showModal() looks, although it was one the last time", () => {
    overflow();
    const { rerender } = render(<Dialog open onClose={noop} title="T">B</Dialog>);
    const body = screen.getByRole("group");
    rerender(<Dialog open={false} onClose={noop} title="T">B</Dialog>);
    let during: string | null = "unset";
    vi.spyOn(HTMLDialogElement.prototype, "showModal").mockImplementation(function (this: HTMLDialogElement) {
      during = body.getAttribute("tabindex");
      this.setAttribute("open", "");
    });
    rerender(<Dialog open onClose={noop} title="T">B</Dialog>);
    expect(during).toBeNull();
    expect(body).toHaveAttribute("tabindex", "0");
  });

  it("adds no marks in a DOM without layout", () => {
    render(<Dialog open onClose={noop} title="T"><p>B</p></Dialog>);
    const frame = screen.getByText("B").closest("[data-psi-dialog-body]")!.parentElement!;
    expect(frame.getAttributeNames()).toEqual(["class"]);
  });

  it("closes with its animation when `open` turns false", () => {
    const { rerender } = render(<Dialog open onClose={noop} title="T">B</Dialog>);
    const dialog = screen.getByRole("dialog");
    rerender(<Dialog open={false} onClose={noop} title="T">B</Dialog>);
    expect(dialog).not.toHaveAttribute("open");
    expect(dialog).not.toHaveAttribute(STILL);
  });

  it("goes at once when it is removed while open", () => {
    const { unmount } = render(<Dialog open onClose={noop} title="T">B</Dialog>);
    const dialog = screen.getByRole("dialog");
    unmount();
    expect(dialog).toHaveAttribute(STILL);
  });

  it("goes at once when Activity hides it, and is unmarked when it is shown again", () => {
    let setMode: (mode: "visible" | "hidden") => void = noop;
    function App() {
      const [mode, set] = useState<"visible" | "hidden">("visible");
      setMode = set;
      return (
        <Activity mode={mode}>
          <Dialog open onClose={noop} title="T">B</Dialog>
        </Activity>
      );
    }
    render(<App />);
    const dialog = document.querySelector("dialog")!;
    act(() => setMode("hidden"));
    expect(dialog.open).toBe(false);
    expect(dialog).toHaveAttribute(STILL);
    act(() => setMode("visible"));
    expect(dialog.open).toBe(true);
    expect(dialog).not.toHaveAttribute(STILL);
  });
});
