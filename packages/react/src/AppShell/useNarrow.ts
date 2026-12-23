import { useSyncExternalStore } from "react";

/** Below `md` (960px, D31). The same condition as the media rules in
 * app-shell.module.css, so CSS and React agree at every width, fractions too. */
const NARROW = "(width < 960px)";

const query = () => (typeof window.matchMedia === "function" ? window.matchMedia(NARROW) : null);

function subscribe(onChange: () => void): () => void {
  const list = query();
  // A stand-in in an app's test may have `matches` and nothing else.
  list?.addEventListener?.("change", onChange);
  return () => list?.removeEventListener?.("change", onChange);
}

/** D188: whether the window is narrower than `md`. False on a server and where
 * there is no `matchMedia`; the CSS covers the time before React knows. */
export function useNarrow(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => query()?.matches ?? false,
    () => false,
  );
}
