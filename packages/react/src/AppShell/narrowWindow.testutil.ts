import { act } from "@testing-library/react";

/** A window whose width class a test switches (D188). jsdom has no matchMedia,
 * and without one the shell takes the window for a wide one. */
export function stubWindow(narrow: boolean) {
  const listeners = new Set<() => void>();
  const original = window.matchMedia;
  const state = { narrow, printing: false };
  window.matchMedia = ((query: string) => ({
    get matches() {
      return query === "print" ? state.printing : state.narrow && !state.printing;
    },
    media: query,
    addEventListener: (_: string, fn: () => void) => listeners.add(fn),
    removeEventListener: (_: string, fn: () => void) => listeners.delete(fn),
  })) as unknown as typeof window.matchMedia;
  return {
    resize(next: boolean) {
      act(() => {
        state.narrow = next;
        for (const fn of [...listeners]) fn();
      });
    },
    /** A sheet of paper is narrower than 960px too, and it is no screen. */
    print(printing: boolean) {
      act(() => {
        state.printing = printing;
        for (const fn of [...listeners]) fn();
      });
    },
    listening: () => listeners.size,
    restore() {
      window.matchMedia = original;
    },
  };
}
