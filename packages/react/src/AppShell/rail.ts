/** What the rail reads of the navigation the app put in the sidebar (D188).
 * All of it is NavTree's public structure: links and buttons in a `<nav>`, a
 * leading `aria-hidden` icon, and a group's entries in a list inside its own. */

/** An entry: what a hint names and a press lands on. */
const RAIL_ENTRY = "nav a[href], nav button";

/** The items of a menu that an entry opens are in its popover, inside the nav
 * and no part of the rail. A popover or a dialog around the whole shell is
 * nothing to it. */
const isEntry = (el: Element, sidebar: Element) => {
  const layer = el.closest("[popover], dialog");
  return !layer || layer.contains(sidebar);
};

/** The entry that `target` is in, or null. */
export function railEntryOf(target: EventTarget | null, sidebar: Element): HTMLElement | null {
  const entry = target instanceof Element ? target.closest<HTMLElement>(RAIL_ENTRY) : null;
  return entry && sidebar.contains(entry) && isEntry(entry, sidebar) ? entry : null;
}

/** A group's entries, which a rail does not draw. */
const NESTED_LIST = "nav ul ul";

/** What a reader hears: `aria-label`, or the text without what is hidden from
 * it, such as a title inside the icon. */
export function entryName(entry: Element): string {
  const copy = entry.cloneNode(true) as Element;
  for (const el of copy.querySelectorAll('[aria-hidden="true"]')) el.remove();
  return (entry.getAttribute("aria-label") ?? copy.textContent ?? "").replace(/\s+/g, " ").trim();
}

/** The list of a group that `el` is in, or null. */
export const nestedListOf = (el: Element | null): HTMLElement | null => el?.closest<HTMLElement>(NESTED_LIST) ?? null;

/** The group button under a press, when it shows and hides a list in the same
 * sidebar. A menu's trigger, which names no list, is not one. */
export function groupButtonOf(target: EventTarget, sidebar: Element): HTMLElement | null {
  if (!(target instanceof Element)) return null;
  const button = target.closest<HTMLElement>("nav button[aria-expanded][aria-controls]");
  if (!button || !isEntry(button, sidebar)) return null;
  const list = button.ownerDocument.getElementById(button.getAttribute("aria-controls") ?? "");
  return list?.tagName === "UL" && sidebar.contains(list) ? button : null;
}

/** The names of the entries a rail draws that have no icon to stand for them. */
export const entriesWithoutIcon = (sidebar: Element): string[] =>
  [...sidebar.querySelectorAll(RAIL_ENTRY)]
    .filter((entry) => isEntry(entry, sidebar) && !nestedListOf(entry) && entry.firstElementChild?.getAttribute("aria-hidden") !== "true")
    .map(entryName);
