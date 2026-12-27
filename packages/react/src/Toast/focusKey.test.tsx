import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { isKey } from "./focusKey.js";
import { Announcement } from "./Announcement.js";
import { Toast } from "./Toast.js";
import { ToastProvider } from "./ToastProvider.js";
import { ToastRegion } from "./ToastRegion.js";
import type { ToastRegionProps } from "./ToastRegion.js";
import { useToast } from "./useToast.js";
import type { ToastHandle } from "./useToast.js";

const key = (init: KeyboardEventInit) => new KeyboardEvent("keydown", init);

describe("isKey (D207)", () => {
  it.each([
    ["F8", { key: "F8" }, true],
    ["F8", { key: "F8", shiftKey: true }, false],
    ["F8", { key: "F9" }, false],
    ["Alt+T", { key: "t", code: "KeyT", altKey: true }, true],
    // A Mac types a sign with Option held; the key is still T.
    ["Alt+T", { key: "†", code: "KeyT", altKey: true }, true],
    ["Alt+T", { key: "t", code: "KeyT" }, false],
    ["Alt+T", { key: "t", code: "KeyT", altKey: true, ctrlKey: true }, false],
    // The letter wins over where it is on the keyboard.
    ["Alt+Q", { key: "a", code: "KeyQ", altKey: true }, false],
    ["Control+Shift+1", { key: "!", code: "Digit1", ctrlKey: true, shiftKey: true }, true],
    ["ctrl+shift+y", { key: "Y", code: "KeyY", ctrlKey: true, shiftKey: true }, true],
    ["Alt+", { key: "Alt", altKey: true }, false],
    ["Alt + T", { key: "t", code: "KeyT", altKey: true }, true],
    ["Cmd+K", { key: "k", code: "KeyK", metaKey: true }, true],
    // A modifier nobody knows is no key, and not the letter alone.
    ["Hyper+K", { key: "k", code: "KeyK" }, false],
  ] as const)("%s and %o: %s", (name, init, want) => {
    expect(isKey(key(init), name)).toBe(want);
  });
});

const region = () => document.querySelector<HTMLElement>("[data-psi-toast-region]")!;
const stack = (props: Partial<ToastRegionProps> = {}, children = <Toast onDismiss={() => {}}>Saved</Toast>) => (
  <>
    <button>Page</button>
    <input aria-label="Name" />
    <input type="checkbox" aria-label="Agree" />
    <textarea aria-label="Notes" />
    <select aria-label="Size"><option>1</option></select>
    <div contentEditable suppressContentEditableWarning tabIndex={0}><b data-testid="rich">Text</b></div>
    <ToastRegion {...props}>{children}</ToastRegion>
  </>
);
/** Press a key where focus is; true when something took it. */
const press = (init: KeyboardEventInit = { key: "F8" }, at: Element = document.activeElement!) => !fireEvent.keyDown(at, init);

afterEach(() => vi.restoreAllMocks());

describe("the key that goes to the toasts (D207)", () => {
  it("F8 focuses the stack and takes the key", () => {
    render(stack());
    screen.getByText("Page").focus();
    expect(press()).toBe(true);
    expect(region()).toHaveFocus();
  });

  it("does nothing without a toast on the screen", () => {
    const { rerender } = render(stack({}, <Announcement>Said</Announcement>));
    expect(press()).toBe(false);
    rerender(stack({}, <></>));
    expect(press()).toBe(false);
    expect(region()).not.toHaveFocus();
  });

  it("never fires where someone types", () => {
    render(stack({ focusKey: "T" }));
    for (const el of [screen.getByLabelText("Name"), screen.getByLabelText("Notes"), screen.getByLabelText("Size"), screen.getByTestId("rich")]) {
      expect(press({ key: "t", code: "KeyT" }, el), el.outerHTML).toBe(false);
    }
    expect(region()).not.toHaveFocus();
    expect(press({ key: "t", code: "KeyT" }, screen.getByLabelText("Agree"))).toBe(true);
  });

  it("nor in a field inside an open shadow root", () => {
    render(stack());
    const host = document.body.appendChild(document.createElement("div"));
    const input = host.attachShadow({ mode: "open" }).appendChild(document.createElement("input"));
    input.focus();
    input.dispatchEvent(new KeyboardEvent("keydown", { key: "F8", bubbles: true, composed: true, cancelable: true }));
    expect(region()).not.toHaveFocus();
    host.remove();
  });

  it("leaves a key something else took, and one that ends a composition", () => {
    render(stack());
    const stop = (e: Event) => e.preventDefault();
    screen.getByText("Page").addEventListener("keydown", stop);
    press({ key: "F8" }, screen.getByText("Page"));
    press({ key: "F8", isComposing: true }, document.body);
    press({ key: "F8", keyCode: 229 }, document.body);
    expect(region()).not.toHaveFocus();
  });

  it("leaves the key where the stack cannot take focus", () => {
    render(stack());
    vi.spyOn(region(), "focus").mockImplementation(() => {}); // inert, under a modal
    expect(press()).toBe(false);
  });

  it("an app can choose another, or none", () => {
    const { rerender } = render(stack({ focusKey: "Alt+T" }));
    expect(press()).toBe(false);
    expect(press({ key: "†", code: "KeyT", altKey: true })).toBe(true);
    (document.activeElement as HTMLElement).blur();
    rerender(stack({ focusKey: null }));
    expect(press()).toBe(false);
    expect(region()).not.toHaveFocus();
  });

  it("focus goes back where it was when the app takes the last toast away", async () => {
    const { rerender } = render(stack({}, <><Toast key="a">A</Toast><Toast key="b">B</Toast></>));
    screen.getByText("Page").focus();
    press();
    rerender(stack({}, <Toast key="b">B</Toast>));
    await act(async () => {});
    expect(region()).toHaveFocus();
    rerender(stack({}, <></>));
    await act(async () => {});
    expect(screen.getByText("Page")).toHaveFocus();
  });

  it("ToastProvider passes it on", () => {
    let toast!: ToastHandle;
    const Grab = () => ((toast = useToast()), null);
    const { rerender } = render(<ToastProvider focusKey="F9"><Grab /></ToastProvider>);
    act(() => void toast.show({ message: "A" }));
    expect(press()).toBe(false);
    expect(press({ key: "F9" })).toBe(true);
    (document.activeElement as HTMLElement).blur();
    rerender(<ToastProvider><Grab /></ToastProvider>);
    expect(press()).toBe(true);
  });
});
