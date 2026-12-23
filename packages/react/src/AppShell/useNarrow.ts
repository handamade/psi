import { useSyncExternalStore } from "react";

/** Below `md` (960px, D31). The same condition as the media rules in
 * app-shell.module.css, so CSS and React agree at every width, fractions too.
 * `screen`, because a sheet of paper is narrower than that as well. */
const NARROW = "screen and (width < 960px)";

const query = (media = NARROW) => (typeof window.matchMedia === "function" ? window.matchMedia(media) : null);

/** The window's last answer: what holds while it prints, when it is no screen.
 * Otherwise printing would open or close the sidebar, and move focus. */
let last = false;
const isNarrow = () => {
  const now = query()?.matches ?? false;
  if (now || !query("print")?.matches) last = now;
  return last;
};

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
    isNarrow,
    () => false,
  );
}
