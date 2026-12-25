import { useCallback, useState, type KeyboardEvent, type PointerEvent } from "react";

const STEP: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };

/** What Shift adds to an arrow key: a twentieth of the chart, so that a long one is 20 presses across at most (D214). Not Page Up and Page Down: a click focuses the plot, and those scroll the page around it. */
const largeStep = (count: number) => Math.max(5, Math.ceil(count / 20));

export interface ActivePoint {
  /** The active category, or null. */
  active: number | null;
  /** Whether the keyboard chose it: only then is the readout announced (D165). */
  byKey: boolean;
  /** Counts the key presses, so that only a press is spoken and not new data under the same point (D187). */
  presses: number;
  point(index: number | null): void;
  clear(): void;
  /** The pointer left the plot. A mouse or pen clears the point it chose. A touch keeps it, since pointerleave follows every lift of the finger, and a point chosen by key stays: blur, Escape or the next tap clears those. */
  leave(e: PointerEvent): void;
  onKeyDown(e: KeyboardEvent): void;
}

interface State {
  index: number | null;
  byKey: boolean;
  presses: number;
}

export function useActivePoint(count: number): ActivePoint {
  const [state, setState] = useState<State>({ index: null, byKey: false, presses: 0 });
  // Cleared, not only hidden: otherwise the point comes back when rows do (D187).
  const gone = state.index !== null && state.index >= count;
  if (gone) setState({ ...state, index: null, byKey: false });
  const active = gone ? null : state.index;
  const point = useCallback((index: number | null) => setState((prev) => ({ ...prev, index, byKey: false })), []);
  const clear = useCallback(() => point(null), [point]);
  const leave = (e: PointerEvent) => {
    if (e.pointerType === "touch" || state.byKey) return;
    clear();
  };
  const onKeyDown = (e: KeyboardEvent) => {
    if (count === 0) return;
    // Alt, Ctrl or Cmd with an arrow, Home or End is the browser's or the system's shortcut, not a move.
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === "Home" || e.key === "End") {
      e.preventDefault();
      const index = e.key === "Home" ? 0 : count - 1;
      setState((prev) => ({ index, byKey: true, presses: prev.presses + 1 }));
      return;
    }
    if (e.key === "Escape") {
      // Only an Escape that clears something is taken: Psi's Dialog skips a prevented one,
      // so the first Escape closes the tooltip and the next closes the Dialog.
      if (active === null) return;
      e.preventDefault();
      clear();
      return;
    }
    const way = STEP[e.key];
    if (way === undefined) return;
    const step = e.shiftKey ? way * largeStep(count) : way;
    e.preventDefault();
    setState((prev) => {
      const cur = prev.index !== null && prev.index < count ? prev.index : null;
      const index = cur === null ? (step > 0 ? 0 : count - 1) : Math.min(count - 1, Math.max(0, cur + step));
      return { index, byKey: true, presses: prev.presses + 1 };
    });
  };
  return { active, byKey: state.byKey, presses: state.presses, point, clear, leave, onKeyDown };
}
