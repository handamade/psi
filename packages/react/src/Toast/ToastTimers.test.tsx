import { Activity, StrictMode, useEffect } from "react";
import { createPortal } from "react-dom";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, act, fireEvent, within } from "@testing-library/react";
import { ToastProvider } from "./ToastProvider.js";
import type { ToastProviderProps } from "./ToastProvider.js";
import { useToast } from "./useToast.js";
import type { ToastHandle, ToastOptions } from "./useToast.js";

/** D190. What a real pointer and a real focus do is in
 * apps/storybook/vr/toast-timers.interaction.spec.ts. */

let toast: ToastHandle;
function Grab() {
  toast = useToast();
  return null;
}
function setup(props: Omit<ToastProviderProps, "children"> = {}) {
  render(
    <ToastProvider {...props}>
      <Grab />
      <input aria-label="elsewhere" />
    </ToastProvider>,
  );
}
const show = (options: ToastOptions) => {
  let id = "";
  act(() => void (id = toast.show(options)));
  return id;
};
const advance = (ms: number) => act(() => void vi.advanceTimersByTime(ms));
const shown = () => [...document.querySelectorAll("[data-psi-toast]")].map((el) => el.querySelector("p, div")!.textContent);
const action = <button type="button">Undo</button>;
const DAY = 86_400_000;
/** The first moment, in ms, at which it is gone; "stays" when a day is not enough. */
function lifetime(options: ToastOptions): number | "stays" {
  show(options);
  for (const ms of [1, 999, 4000, 5000, 10_000, DAY]) {
    advance(ms);
    if (shown().length === 0) return Date.now() - start;
  }
  return "stays";
}
let start = 0;

beforeEach(() => {
  vi.useFakeTimers();
  start = Date.now();
});
afterEach(() => vi.useRealTimers());

describe("how long a toast stays (D190)", () => {
  it.each<[string, Omit<ToastProviderProps, "children">, ToastOptions, number | "stays"]>([
    ["plain", {}, { message: "m" }, 5000],
    ["warning", {}, { message: "m", variant: "warning" }, 5000],
    ["danger", {}, { message: "m", variant: "danger" }, "stays"],
    ["with an action", {}, { message: "m", action }, "stays"],
    ["with an action that renders nothing", {}, { message: "m", action: false }, 5000],
    ["danger, the old time", { dangerDuration: 5000 }, { message: "m", variant: "danger" }, 5000],
    ["with an action, the old time", { actionDuration: 10_000 }, { message: "m", action }, 10_000],
    ["danger with an action takes the longer", { actionDuration: 10_000, dangerDuration: 5000 }, { message: "m", action, variant: "danger" }, 10_000],
    ["danger with an action stays when either does", { actionDuration: 10_000 }, { message: "m", action, variant: "danger" }, "stays"],
    ["provider duration null", { duration: null }, { message: "m" }, "stays"],
    ["show() duration", {}, { message: "m", duration: 1000 }, 1000],
    ["show() duration over danger and an action", {}, { message: "m", variant: "danger", action, duration: 1000 }, 1000],
    ["show() duration null", {}, { message: "m", duration: null }, "stays"],
    ["show() duration undefined is not set", {}, { message: "m", duration: undefined }, 5000],
    ["Infinity", {}, { message: "m", duration: Infinity }, "stays"],
    ["longer than setTimeout can count", {}, { message: "m", duration: 2 ** 31 }, "stays"],
  ])("%s", (_name, props, options, expected) => {
    setup(props);
    expect(lifetime(options)).toBe(expected);
  });

  it("a toast that stays has a dismiss button", () => {
    setup();
    show({ message: "failed", variant: "danger" });
    act(() => screen.getByRole("button", { name: "Dismiss notification", hidden: true }).click());
    expect(shown()).toEqual([]);
  });
});

describe("hover and keyboard focus pause separately (D190)", () => {
  const region = () => screen.getByRole("status", { hidden: true }).parentElement!;
  const dismiss = () => screen.getByRole("button", { name: "Dismiss notification", hidden: true });
  /** jsdom counts focus as the keyboard's only after a key. */
  const byKeyboard = (el: HTMLElement) =>
    act(() => {
      el.focus();
      fireEvent.keyDown(el, { key: "Tab" });
    });
  const over = () => act(() => void fireEvent.pointerOver(region()));
  const away = () => act(() => void fireEvent.pointerOver(document.body));

  it("the pointer leaving keeps the pause while focus is inside", () => {
    setup();
    show({ message: "m" });
    over();
    byKeyboard(dismiss());
    away();
    advance(DAY);
    expect(shown()).toEqual(["m"]);
    act(() => screen.getByLabelText("elsewhere").focus());
    advance(5000);
    expect(shown()).toEqual([]);
  });

  it("focus leaving keeps the pause while the pointer is inside", () => {
    setup();
    show({ message: "m" });
    over();
    byKeyboard(dismiss());
    act(() => screen.getByLabelText("elsewhere").focus());
    advance(DAY);
    expect(shown()).toEqual(["m"]);
    away();
    advance(5000);
    expect(shown()).toEqual([]);
  });

  it("the pointer leaving the window ends the hover", () => {
    setup();
    show({ message: "m" });
    over();
    act(() => void fireEvent.pointerOut(region(), { relatedTarget: null }));
    advance(5000);
    expect(shown()).toEqual([]);
  });

  it("a removal that reports no blur ends the focus pause", () => {
    // Firefox fires no focusout for a removed node: swallow it here.
    const swallow = (event: Event) => event.stopImmediatePropagation();
    setup();
    const gone = show({ message: "gone" });
    byKeyboard(dismiss());
    window.addEventListener("focusout", swallow, true);
    window.addEventListener("blur", swallow, true);
    act(() => {
      toast.dismiss(gone);
      screen.getByLabelText("elsewhere").focus();
    });
    window.removeEventListener("focusout", swallow, true);
    window.removeEventListener("blur", swallow, true);
    show({ message: "next" });
    advance(5000);
    expect(shown()).toEqual([]);
  });

  it("a second pointer elsewhere does not end the first one's hover", () => {
    setup();
    show({ message: "m" });
    act(() => void fireEvent.pointerOver(region(), { pointerId: 1 }));
    act(() => void fireEvent.pointerOver(document.body, { pointerId: 2 }));
    advance(DAY);
    expect(shown()).toEqual(["m"]);
    act(() => void fireEvent.pointerOver(document.body, { pointerId: 1 }));
    advance(5000);
    expect(shown()).toEqual([]);
  });

  it("in a shadow root the pointer leaving a toast for its neighbour ends the hover", () => {
    const host = document.body.appendChild(document.createElement("div"));
    const root = host.attachShadow({ mode: "open" });
    const container = root.appendChild(document.createElement("div"));
    const neighbour = root.appendChild(document.createElement("p"));
    render(<ToastProvider><Grab /></ToastProvider>, { container });
    show({ message: "m" });
    const inRoot = () => root.querySelectorAll("[data-psi-toast]").length;
    act(() => void fireEvent.pointerOver(root.querySelector("[data-psi-toast]")!));
    // Between two elements of one shadow tree nothing reaches the document.
    act(() => void neighbour.dispatchEvent(new PointerEvent("pointerover", { bubbles: true, composed: false })));
    advance(5000);
    expect(inRoot()).toBe(0);
    host.remove();
  });

  it("a menu a toast has put elsewhere in the page belongs to it, for the pointer and for focus", () => {
    setup();
    show({ message: "m", duration: 5000, action: createPortal(<button type="button">In a portal</button>, document.body) });
    const item = screen.getByText("In a portal");
    act(() => void fireEvent.pointerOver(item));
    advance(DAY);
    expect(shown()).toEqual(["m"]);
    byKeyboard(item);
    away();
    show({ message: "another", duration: null });
    advance(DAY);
    expect(shown()).toEqual(["m", "another"]);
    act(() => screen.getByLabelText("elsewhere").focus());
    advance(5000);
    expect(shown()).toEqual(["another"]);
  });

  it("a toast that stays is not given a timer by a pause", () => {
    setup();
    show({ message: "m", variant: "danger" });
    over();
    away();
    advance(DAY);
    expect(shown()).toEqual(["Error:m"]);
  });
});

describe("key (D190)", () => {
  it("replaces the toast in place, returns its id and starts its timer again", () => {
    setup();
    const first = show({ key: "fills", message: "1 filled" });
    show({ message: "other", duration: null });
    const el = document.querySelector("[data-psi-toast]");
    advance(4000);
    expect(show({ key: "fills", message: "2 filled", variant: "success" })).toBe(first);
    expect(shown()).toEqual(["Success:2 filled", "other"]);
    expect(document.querySelector("[data-psi-toast]")).toBe(el);
    advance(4999);
    expect(shown()).toHaveLength(2);
    advance(1);
    expect(shown()).toEqual(["other"]);
  });

  it("sees a toast shown in the same tick", () => {
    setup();
    act(() => {
      for (let n = 1; n <= 20; n++) toast.show({ key: "fills", message: `${n} filled` });
    });
    expect(shown()).toEqual(["20 filled"]);
  });

  it("carries nothing over, the timer included", () => {
    setup();
    show({ key: "k", message: "failed", variant: "danger", action });
    show({ key: "k", message: "done" });
    expect(shown()).toEqual(["done"]);
    expect(screen.queryByText("Undo")).toBeNull();
    advance(5000);
    expect(shown()).toEqual([]);
    show({ key: "k", message: "again", duration: 1000 });
    show({ key: "k", message: "stuck", variant: "danger" });
    advance(DAY);
    expect(shown()).toEqual(["Error:stuck"]);
  });

  it("shows a new toast once the old one has gone", () => {
    setup();
    const first = show({ key: "k", message: "a" });
    advance(5000);
    expect(show({ key: "k", message: "b" })).not.toBe(first);
    act(() => toast.clear());
    show({ key: "k", message: "c" });
    expect(shown()).toEqual(["c"]);
  });

  it("restarts at the full time when it is replaced during a pause", () => {
    setup();
    show({ key: "k", message: "a" });
    advance(4000);
    act(() => void fireEvent.pointerOver(screen.getByRole("status", { hidden: true })));
    show({ key: "k", message: "b" });
    act(() => void fireEvent.pointerOver(document.body));
    advance(4999);
    expect(shown()).toEqual(["b"]);
    advance(1);
    expect(shown()).toEqual([]);
  });
});

describe("the limit (D190)", () => {
  it("pushes out the oldest toast with a timer, never one that stays", () => {
    setup({ limit: 2 });
    show({ message: "failed", variant: "danger" });
    show({ message: "a" });
    show({ message: "b" });
    expect(shown()).toEqual(["b", "Error:failed"]);
  });

  it("gives way to toasts that stay, and to the one just shown", () => {
    setup({ limit: 2 });
    for (const n of [1, 2, 3]) show({ message: `e${n}`, variant: "danger" });
    show({ message: "a" });
    show({ message: "b" });
    expect(within(screen.getByRole("alert", { hidden: true })).getAllByText(/^Error:/)).toHaveLength(3);
    expect(shown()).toEqual(["b", "Error:e1", "Error:e2", "Error:e3"]);
  });

  it("a toast that is replaced does not push another out", () => {
    setup({ limit: 2 });
    show({ message: "a" });
    show({ key: "k", message: "b" });
    show({ key: "k", message: "c" });
    expect(shown()).toEqual(["a", "c"]);
  });

  it("of 0 shows only what stays", () => {
    setup({ limit: 0 });
    show({ message: "failed", variant: "danger" });
    show({ message: "a" });
    expect(shown()).toEqual(["Error:failed"]);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("a toast pushed out leaves no timer behind", () => {
    setup({ limit: 1 });
    act(() => {
      for (let n = 0; n < 20; n++) toast.show({ message: `${n}` });
    });
    expect(vi.getTimerCount()).toBe(1);
  });
});

describe("timers outlive the provider's effects (D190)", () => {
  it("a toast hidden and shown again by Activity leaves with the time that was left", () => {
    const tree = (mode: "visible" | "hidden") => (
      <Activity mode={mode}>
        <ToastProvider><Grab /></ToastProvider>
      </Activity>
    );
    const { rerender } = render(tree("visible"));
    show({ message: "m" });
    act(() => void fireEvent.pointerOver(screen.getByRole("status", { hidden: true })));
    advance(3000);
    rerender(tree("hidden"));
    advance(DAY);
    rerender(tree("visible"));
    expect(shown()).toEqual(["m"]);
    advance(5000);
    expect(shown()).toEqual([]);
  });

  it("a toast shown as the app mounts leaves, in StrictMode too", () => {
    function Greeting() {
      const { show } = useToast();
      useEffect(() => void show({ message: "hi" }), [show]);
      return null;
    }
    render(<StrictMode><ToastProvider><Greeting /></ToastProvider></StrictMode>);
    expect(shown()).toContain("hi");
    advance(5000);
    expect(shown()).toEqual([]);
  });

  it("nothing is left running after unmount", () => {
    const { unmount } = render(<ToastProvider><Grab /></ToastProvider>);
    show({ message: "m" });
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe("a pile opened by a tap (D232)", () => {
  // Where the toasts stand is in apps/storybook/vr/toast-stack.interaction.spec.ts.
  const tap = (el: Element) => {
    fireEvent.pointerOver(el, { pointerId: 7, pointerType: "touch" });
    fireEvent.pointerDown(el, { pointerId: 7, pointerType: "touch" });
    fireEvent.pointerOut(el, { pointerId: 7, pointerType: "touch", relatedTarget: null });
    fireEvent.click(el);
  };

  it("holds the timers until a tap elsewhere", () => {
    setup();
    show({ message: "one" });
    show({ message: "two" });
    tap(screen.getByText("two"));
    advance(DAY);
    expect(shown()).toEqual(["one", "two"]);
    fireEvent.pointerDown(screen.getByLabelText("elsewhere"), { pointerId: 8, pointerType: "touch" });
    advance(5000);
    expect(shown()).toEqual([]);
  });

  it("holds them until a second tap on the pile", () => {
    setup();
    show({ message: "one" });
    show({ message: "two" });
    tap(screen.getByText("two"));
    tap(screen.getByText("one"));
    advance(5000);
    expect(shown()).toEqual([]);
  });

  it("holds nothing once the pile that was tapped is gone, though there is another", () => {
    setup({ limit: 8 });
    show({ message: "one" });
    show({ message: "two" });
    show({ message: "between", action });
    const last = [show({ message: "three" }), show({ message: "four" })];
    tap(screen.getByText("four"));
    act(() => last.forEach((id) => toast.dismiss(id)));
    advance(5000);
    expect(shown()).toEqual(["between"]);
  });

  it("holds nothing once one toast is left", () => {
    setup();
    show({ message: "one" });
    const two = show({ message: "two" });
    tap(screen.getByText("two"));
    act(() => toast.dismiss(two));
    advance(5000);
    expect(shown()).toEqual([]);
  });

  it.each<[string, Omit<ToastProviderProps, "children">, ToastOptions]>([
    ["a toast alone", {}, { message: "two", variant: "danger" }],
    ["beside one with an action", {}, { message: "two", action }],
    ["beside a warning", {}, { message: "two", variant: "warning", duration: null }],
    ["beside one without a timer", {}, { message: "two", duration: null }],
    ["beside one for the assertive half", {}, { message: "two", politeness: "assertive", duration: DAY }],
    ["with `expanded`", { expanded: true }, { message: "two" }],
  ])("does nothing where there is no pile: %s", (_, props, second) => {
    setup(props);
    show({ message: "one" });
    show(second);
    tap(screen.getByText("one"));
    advance(5000);
    expect(shown()).not.toContain("one");
  });

  it("leaves a tap on a button in the pile to the button", () => {
    setup();
    show({ message: "one" });
    show({ message: "two" });
    tap(screen.getAllByRole("button", { name: "Dismiss notification" })[1]!);
    expect(shown()).toEqual(["one"]);
    advance(5000);
    expect(shown()).toEqual([]);
  });
});

it("leaves nothing of a closed toast in a page that cannot animate (D232)", () => {
  setup();
  const id = show({ message: "one" });
  act(() => toast.dismiss(id));
  expect(screen.queryByText("one")).toBeNull();
  expect(document.querySelector("[data-psi-toast-leaving]")).toBeNull();
});
