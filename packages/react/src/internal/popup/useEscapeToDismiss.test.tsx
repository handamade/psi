import { afterEach, describe, expect, it, vi } from "vitest";
import { createEvent, fireEvent, render } from "@testing-library/react";
import { useRef } from "react";
import { isHintEscape, useEscapeToDismiss } from "./useEscapeToDismiss.js";

function Hint({ active = true, onEscape }: { active?: boolean; onEscape: () => void }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEscapeToDismiss({ ref, active, onEscape });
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
  it("prevents and marks the key before a React handler above the focused element sees it", () => {
    const onEscape = vi.fn();
    const seen: unknown[] = [];
    const { getByRole } = render(
      <div onKeyDown={(e) => seen.push([e.defaultPrevented, isHintEscape(e.nativeEvent)])}>
        <button>b</button>
        <Hint onEscape={onEscape} />
      </div>,
    );
    expect(press(getByRole("button"), { key: "Escape" })).toBe(true);
    expect(onEscape).toHaveBeenCalledTimes(1);
    expect(seen).toEqual([[true, true]]);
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
    expect(press(document.body, { key: "Escape", keyCode: 229 })).toBe(false);
    expect(onEscape).not.toHaveBeenCalled();
  });

  it("marks no other key", () => {
    render(<Hint onEscape={() => {}} />);
    const event = createEvent.keyDown(document.body, { key: "Enter", cancelable: true });
    fireEvent(document.body, event);
    expect(isHintEscape(event)).toBe(false);
  });
});
