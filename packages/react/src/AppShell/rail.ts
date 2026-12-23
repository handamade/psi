/** What the rail reads of the navigation the app put in the sidebar (D188).
 * All of it is NavTree's public structure: links and buttons in a `<nav>`, a
 * leading `aria-hidden` icon, and a group's entries in a list inside its own. */

/** An entry: what a hint names and a press lands on. */
export const RAIL_ENTRY = "nav a[href], nav button";

/** A group's entries, which a rail does not draw. */
const NESTED_LIST = "nav ul ul";

/** What a reader hears: `aria-label`, or the text. */
export const entryName = (entry: Element): string =>
  (entry.getAttribute("aria-label") ?? entry.textContent ?? "").replace(/\s+/g, " ").trim();

/** The list of a group that `el` is in, or null. */
export const nestedListOf = (el: Element | null): HTMLElement | null => el?.closest<HTMLElement>(NESTED_LIST) ?? null;

/** The group button under a press, when it shows and hides a list in the same
 * sidebar. A menu's trigger, which names no list, is not one. */
export function groupButtonOf(target: EventTarget, sidebar: Element): HTMLElement | null {
  if (!(target instanceof Element)) return null;
  const button = target.closest<HTMLElement>("nav button[aria-expanded][aria-controls]");
  if (!button) return null;
  const list = button.ownerDocument.getElementById(button.getAttribute("aria-controls") ?? "");
  return list?.tagName === "UL" && sidebar.contains(list) ? button : null;
}

/** The names of the entries a rail draws that have no icon to stand for them. */
export const entriesWithoutIcon = (sidebar: Element): string[] =>
  [...sidebar.querySelectorAll(RAIL_ENTRY)]
    .filter((entry) => !nestedListOf(entry) && entry.firstElementChild?.getAttribute("aria-hidden") !== "true")
    .map(entryName);
