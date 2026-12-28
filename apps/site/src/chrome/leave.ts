/** The leaving half of the crossing between the three sites (D235): a cover that grows from the mark
 * under a name while the browser fetches the next site. The click is never held. */

/** How long a covered page waits for the next site before it comes back. Not a movement: a page that
 * cannot be read must not stay that way when the network is gone. */
export const PATIENCE_MS = 4000;

/** Whether a page still draws while the browser fetches the next one. Safari's engine stops every frame
 * of the old page at the click, so its visitor would see the next site flash whole in the cover's colour
 * with nothing leading to it. There a name is a plain link. No feature tells this, so it asks who
 * made the browser; every browser on an iPhone has the same engine and the same answer. */
const drawsWhileLeaving = () => navigator.vendor !== "Apple Computer, Inc.";

/** Less motion, or the visitor's own colours in place of the page's: no cover, on either side. */
const PLAIN = "(prefers-reduced-motion: reduce), (forced-colors: active)";

/** Whether a plain click on a name may start the crossing. */
export const mayCross = () => drawsWhileLeaving() && !matchMedia(PLAIN).matches;

let cover: HTMLElement | null = null;
let patience: ReturnType<typeof setTimeout> | undefined;

/** The page as it was, at once. */
export function uncover(): void {
  clearTimeout(patience);
  cover?.remove();
  cover = null;
  removeEventListener("keydown", onKey, true);
  removeEventListener("pagehide", uncover);
  removeEventListener("pageshow", uncover);
}

function onKey(event: KeyboardEvent): void {
  if (event.key === "Escape") uncover();
}

/** Covers the page in `colour`, from the 2px mark at the lower edge of `name`. The second press of a
 * double click finds it under way. */
export function coverFrom(name: Element, colour: string): void {
  if (cover) return;
  const box = name.getBoundingClientRect();
  const el = document.createElement("div");
  el.className = "site-cover";
  el.setAttribute("aria-hidden", "true");
  const set = (key: string, value: string) => el.style.setProperty(key, value);
  set("--site-cover", colour);
  set("--site-mark-x", `${box.left}px`);
  set("--site-mark-y", `${box.bottom - 2}px`);
  set("--site-mark-w", String(box.width / document.documentElement.clientWidth));
  set("--site-mark-h", String(2 / innerHeight));
  // A popover, so that it is over the Menu drawer too. In it as well: outside a modal dialog nothing takes a press.
  el.popover = "manual";
  (name.closest("dialog") ?? document.body).append(el);
  el.showPopover?.();
  cover = el;
  patience = setTimeout(uncover, PATIENCE_MS);
  addEventListener("keydown", onKey, true);
  // Off before the browser keeps the page for Back, so Back shows the page and not the cover.
  addEventListener("pagehide", uncover);
  addEventListener("pageshow", uncover);
}
