import { afterEach, describe, expect, it, vi } from "vitest";
import { createEvent, fireEvent, render } from "@testing-library/react";
import { useRef } from "react";
import { useEscapeToDismiss } from "./useEscapeToDismiss.js";

function Hint({ active = true, onEscape, passOn }: { active?: boolean; onEscape: () => void; passOn?: () => boolean }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEscapeToDismiss({ ref, active, onEscape, passOn });
  return <span ref={ref} />;
}

/** Presses a key on `target` and says whether it was prevented. */
function press(target: Element, init: KeyboardEventInit & { key: string }) {
  const event = createEvent.keyDown(target, { bubbles: true, cancelable: true, ...init });
  fireEvent(target, event);
  return event.defaultPrevented;
}

afterEach(() => vi.restoreAllMocks());

describe("useEscapeToDismiss (D186)", () => {
  it("takes the key before a React handler above the focused element sees it", () => {
    const onEscape = vi.fn();
    const above = vi.fn();
    const { getByRole } = render(
      <div onKeyDown={above} onKeyDownCapture={above}>
        <button>b</button>
        <Hint onEscape={onEscape} />
      </div>,
    );
    expect(press(getByRole("button"), { key: "Escape" })).toBe(true);
    expect(onEscape).toHaveBeenCalledTimes(1);
    expect(above).not.toHaveBeenCalled();
  });

  it("dismisses every hint that shows on the one key", () => {
    const first = vi.fn();
    const second = vi.fn();
    render(<><Hint onEscape={first} /><Hint onEscape={second} /></>);
    press(document.body, { key: "Escape" });
    expect(first).toHaveBeenCalledTimes(1);
    expect(second).toHaveBeenCalledTimes(1);
  });

  it("leaves the key alone while inactive, for other keys and during composition", () => {
    const onEscape = vi.fn();
    const { rerender } = render(<Hint active={false} onEscape={onEscape} />);
    expect(press(document.body, { key: "Escape" })).toBe(false);
    rerender(<Hint onEscape={onEscape} />);
    expect(press(document.body, { key: "Enter" })).toBe(false);
    expect(press(document.body, { key: "Escape", isComposing: true })).toBe(false);
    expect(onEscape).not.toHaveBeenCalled();
  });

  it("with passOn, dismisses and lets the key go on", () => {
    const onEscape = vi.fn();
    const above = vi.fn();
    const { getByRole } = render(
      <div onKeyDown={above}>
        <button>b</button>
        <Hint onEscape={onEscape} passOn={() => true} />
      </div>,
    );
    expect(press(getByRole("button"), { key: "Escape" })).toBe(false);
    expect(onEscape).toHaveBeenCalledTimes(1);
    expect(above).toHaveBeenCalledTimes(1);
  });
});
