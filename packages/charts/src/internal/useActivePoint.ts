import { useCallback, useState, type KeyboardEvent } from "react";

const STEP: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };

export interface ActivePoint {
  /** The active category, or null. */
  active: number | null;
  /** Whether the keyboard chose it: only then is the readout announced (D165). */
  byKey: boolean;
  point(index: number | null): void;
  clear(): void;
  onKeyDown(e: KeyboardEvent): void;
}

export function useActivePoint(count: number): ActivePoint {
  const [state, setState] = useState<{ index: number | null; byKey: boolean }>({ index: null, byKey: false });
  const active = state.index !== null && state.index < count ? state.index : null;
  const point = useCallback((index: number | null) => setState({ index, byKey: false }), []);
  const clear = useCallback(() => setState({ index: null, byKey: false }), []);
  const onKeyDown = (e: KeyboardEvent) => {
    if (count === 0) return;
    if (e.key === "Home" || e.key === "End") {
      e.preventDefault();
      setState({ index: e.key === "Home" ? 0 : count - 1, byKey: true });
      return;
    }
    if (e.key === "Escape") {
      setState({ index: null, byKey: false });
      return;
    }
    const step = STEP[e.key];
    if (step === undefined) return;
    e.preventDefault();
    setState((prev) => {
      const cur = prev.index !== null && prev.index < count ? prev.index : null;
      const index = cur === null ? (step > 0 ? 0 : count - 1) : Math.min(count - 1, Math.max(0, cur + step));
      return { index, byKey: true };
    });
  };
  return { active, byKey: state.byKey, point, clear, onKeyDown };
}
