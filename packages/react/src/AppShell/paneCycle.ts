/** D171 — F6 stops in an AppShell, found in the DOM on each press, so a pane
 * needs no registration and a collapsed or nested pane needs no bookkeeping. */

/** The header, the sidebar when shown, then each leaf SplitPane in main that
 * is not inside a hidden ancestor, or main itself when it holds none. */
export function f6Stops(header: HTMLElement | null, sidebar: HTMLElement | null, main: HTMLElement): HTMLElement[] {
  const panes = [...main.querySelectorAll<HTMLElement>("[data-psi-split-pane]")].filter(
    (pane) => !pane.querySelector("[data-psi-split-pane]") && !pane.closest("[hidden]"),
  );
  return [header, sidebar, ...(panes.length > 0 ? panes : [main])].filter((el): el is HTMLElement => el != null);
}

/** The stop after (or before) the one holding `active`; the first (or last)
 * when no stop holds it. Wraps around. */
export function nextStop(stops: HTMLElement[], active: Element | null, back: boolean): HTMLElement | undefined {
  if (stops.length === 0) return undefined;
  const i = active ? stops.findIndex((stop) => stop.contains(active)) : -1;
  if (i < 0) return back ? stops[stops.length - 1] : stops[0];
  return stops[(i + (back ? stops.length - 1 : 1)) % stops.length];
}
