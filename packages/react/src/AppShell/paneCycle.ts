import { isNowhere } from "../internal/focus/focusReturn.js";

/** D171 — F6 stops in an AppShell, found in the DOM on each press, so a pane
 * needs no registration and a collapsed or nested pane needs no bookkeeping.
 * D192: the page may be in shadow trees, or have some, so every question here is
 * asked of an element and then of the host its tree hangs on. */

const hostOf = (el: Element): Element | null => {
  const root = el.getRootNode();
  return "host" in root ? (root as ShadowRoot).host : null;
};

/** `el`, then the host of its shadow tree, and so on out. */
function* outward(el: Element): Generator<Element> {
  for (let at: Element | null = el; at; at = hostOf(at)) yield at;
}

/** The element that has focus, looked for in open shadow roots too; null when
 * nothing has it. */
export function activeIn(doc: Document): Element | null {
  let active = doc.activeElement;
  while (active?.shadowRoot?.activeElement) active = active.shadowRoot.activeElement;
  return isNowhere(active) ? null : active;
}

/** Whether `el` is in something that matches, across shadow roots. */
export const isWithin = (el: Element, selector: string): boolean => [...outward(el)].some((at) => at.closest(selector) !== null);

/** Whether focus can land on a stop. A test's DOM has no layout to ask. */
const canStop = (el: HTMLElement): boolean =>
  !isWithin(el, "[inert]") && (el.checkVisibility?.({ visibilityProperty: true }) ?? el.closest("[hidden]") === null);

/** The header, the sidebar when shown, then each leaf SplitPane in main, or main
 * itself when it holds none that focus can land on. */
export function f6Stops(header: HTMLElement | null, sidebar: HTMLElement | null, main: HTMLElement): HTMLElement[] {
  const panes = [...main.querySelectorAll<HTMLElement>("[data-psi-split-pane]")].filter(
    (pane) => !pane.querySelector("[data-psi-split-pane]") && canStop(pane),
  );
  return [header, sidebar, ...(panes.length > 0 ? panes : [main])].filter((el): el is HTMLElement => el !== null && canStop(el));
}

/** Whether `stop` begins after `active` does, seen from the tree they share. */
function isAfter(stop: Element, active: Element): boolean {
  for (const from of outward(active)) {
    for (const to of outward(stop)) {
      if (from.getRootNode() !== to.getRootNode()) continue;
      return (from.compareDocumentPosition(to) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
    }
  }
  return false;
}

/** The stop after (or before) the one holding `active`, or, when none does,
 * after (or before) the place `active` has in the document (D192). With nothing
 * focused, the first (or last). Wraps around. */
export function nextStop(stops: HTMLElement[], active: Element | null, back: boolean): HTMLElement | undefined {
  const count = stops.length;
  if (count === 0) return undefined;
  const holder = active ? stops.findIndex((stop) => [...outward(active)].some((at) => stop.contains(at))) : -1;
  if (holder >= 0) return stops[(holder + (back ? count - 1 : 1)) % count];
  const after = active ? stops.findIndex((stop) => isAfter(stop, active)) : 0;
  const next = after < 0 ? count : after;
  return stops[(back ? next - 1 + count : next) % count];
}

/** Focuses a stop as a named group, and takes the name off when focus leaves it
 * (D207). Not a landmark: the banner and the nav are inside. Not there for good
 * either: axe's `region` rule takes a name outside a landmark for content. */
export function focusNamed(el: HTMLElement, name: string) {
  el.setAttribute("role", "group");
  el.setAttribute("aria-label", name);
  el.focus();
  const onBlur = () => {
    // Another window took focus, and gives it back to `el`.
    if ((el.getRootNode() as Document | ShadowRoot).activeElement === el) return;
    el.removeAttribute("role");
    el.removeAttribute("aria-label");
    el.removeEventListener("blur", onBlur);
  };
  el.addEventListener("blur", onBlur);
  onBlur();
}
