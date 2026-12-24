// packages/react/src/Dialog/modalStack.ts
import { afterNextFrame } from "../internal/afterNextFrame.js";

/** What the stack needs from the Dialog that owns an element (D177). */
export interface ModalOwner {
  /** Focus the dialog's `initialFocus`, if it has one. */
  focusInitial: () => void;
  /** D201: lay out the body, once the browser has shown the dialog. */
  settle: () => void;
  /** Close it as a hide does: reported as "unmount", reopened on a reveal. */
  hide: () => void;
  /** Undo `hide`, if the dialog is still meant to be open. */
  reveal: () => void;
}

interface OpenModal extends ModalOwner {
  el: HTMLDialogElement;
  /** D190: other libraries' modals that were open before it, so under it. */
  over: ReadonlySet<Element>;
}

/** D149, D152: the open Psi modals, in the order Psi called showModal() on
 * them, so the last open one is on top. Kept by the calls themselves, so it
 * never waits for an effect to re-run. */
const openModals: OpenModal[] = [];

/** D177: modals an outer one closed when it was hidden or removed, topmost
 * first. Kept here and not by the outer Dialog, which may be gone for good
 * while its replacement holds them again. A dialog that is itself hidden or
 * removed leaves the list: its own effect reopens it. */
const hiddenModals: OpenModal[] = [];

/** D201: on a dialog while it is being shown. */
const OPENING = "data-psi-opening";

/** D201: showModal(), with the first focus on the first control. The browser
 * would give it to a box that scrolls, as Chromium and Firefox do, or to a body
 * that is still a tab stop from the last time. So for as long as it looks, the
 * scrolling parts are overflow: hidden, which still lets it scroll a focused
 * field into view, and the body is no tab stop. */
function showSettled(el: HTMLDialogElement, settle: () => void): void {
  const stops = Array.from(el.querySelectorAll("[data-psi-dialog-body][tabindex]"));
  for (const stop of stops) stop.removeAttribute("tabindex");
  el.removeAttribute(STILL);
  el.setAttribute(OPENING, "");
  try {
    el.showModal();
    settle();
  } finally {
    el.removeAttribute(OPENING);
    for (const stop of stops) stop.setAttribute("tabindex", "0");
  }
}

/** D201: on a dialog that closes with no closing animation. */
export const STILL = "data-psi-still";

export function forgetHidden(el: HTMLDialogElement): void {
  const i = hiddenModals.findIndex((m) => m.el === el);
  if (i !== -1) hiddenModals.splice(i, 1);
}

/** D149, D177: Psi's own close() calls whose `close` event has not arrived,
 * one record each. Kept per call, not inferred from `open`: the event comes
 * later, after a passive cleanup or a quick reopen may have run. */
const ownCloses = new WeakMap<HTMLDialogElement, object[]>();

const waitingForChange = new Set<() => void>();

/** D180: called whenever the topmost modal may have changed, for as long as it
 * is subscribed: what `topmostOpenModal` is to `useSyncExternalStore`. */
const subscribers = new Set<() => void>();

export function subscribeModals(callback: () => void): () => void {
  subscribers.add(callback);
  return () => void subscribers.delete(callback);
}

/** D190: exported for another library's modal, which nobody reports: whoever
 * finds that `topmostModal` has changed tells the rest. */
export const tellSubscribers = () => {
  for (const callback of [...subscribers]) callback();
};

/** D177: call `callback` once, when a modal next leaves the stack; returns the
 * cancel. A `close` event cannot tell this: it never reaches the document from
 * a dialog that was removed. */
export function onNextModalGone(callback: () => void): () => void {
  waitingForChange.add(callback);
  return () => void waitingForChange.delete(callback);
}

export function forgetModal(el: HTMLDialogElement): void {
  const i = openModals.findIndex((m) => m.el === el);
  if (i === -1) return;
  openModals.splice(i, 1);
  const callbacks = [...waitingForChange];
  waitingForChange.clear();
  for (const callback of callbacks) callback();
  tellSubscribers();
}

/** The open Psi modals inside `el`, topmost first. */
function openModalsInside(el: HTMLDialogElement): OpenModal[] {
  return openModals.filter((m) => m.el !== el && m.el.open && el.contains(m.el)).reverse();
}

/** showModal(), focus `initialFocus` (D101: after the platform's own focusing,
 * so it wins), and put the element on top of the stack.
 *
 * D177: React runs a child's effects first, so of nested dialogs opened in one
 * commit the inner one is already open here, and would end up below. Close
 * those first, topmost first, so each showModal() remembers the element focus
 * must return to, then open them again above this one. */
export function showModalTracked(el: HTMLDialogElement, owner: ModalOwner): void {
  const inside = openModalsInside(el);
  for (const inner of inside) closeTracked(inner.el, true);
  const show = (modal: Omit<OpenModal, "over">) => {
    const over = new Set(otherModals(modal.el.ownerDocument));
    showSettled(modal.el, modal.settle);
    forgetModal(modal.el);
    openModals.push({ ...modal, over });
    tellSubscribers();
    modal.focusInitial();
  };
  show({ el, ...owner });
  for (const inner of inside.reverse()) show(inner);
  const hidden = hiddenModals.filter((m) => m.el !== el && el.contains(m.el)).reverse();
  for (const inner of hidden) {
    forgetHidden(inner.el);
    inner.reveal();
  }
}

/** Take the element off the stack, then close() it, recording that Psi did.
 * D201: `still` for a dialog that goes at once, without its closing animation. */
export function closeTracked(el: HTMLDialogElement, still = false): void {
  forgetModal(el);
  if (!el.open) return; // close() does nothing, and fires no event
  if (still) el.setAttribute(STILL, "");
  const record = {};
  const records = ownCloses.get(el) ?? [];
  records.push(record);
  ownCloses.set(el, records);
  el.close();
  tellSubscribers(); // D190: until now the browser still had it on top
  // D177: where close() fires no event (a test stand-in), the record would
  // swallow the next outside close, so it expires. After two frames, not one:
  // Chromium delivers `close` at the start of a frame, and a close() made
  // there, by an app answering another dialog's `close`, has its own event in
  // the frame after, while this frame's callbacks are still to run.
  const doc = el.ownerDocument;
  afterNextFrame(doc, () =>
    afterNextFrame(doc, () => {
      const i = records.indexOf(record);
      if (i !== -1) records.splice(i, 1);
    }),
  );
}

/** For a `close` event: true when it belongs to one of Psi's own closes. */
export function takeOwnClose(el: HTMLDialogElement): boolean {
  return ownCloses.get(el)?.shift() !== undefined;
}

/** D177: hide the open Psi modals inside `el`, topmost first. React runs a
 * parent's cleanup before its children's, and while an inner modal is open the
 * rest of the page is inert, so the outer one could not return focus. They
 * come back when a dialog around them opens (showModalTracked). */
export function hideModalsInside(el: HTMLDialogElement): void {
  for (const inner of openModalsInside(el)) {
    inner.hide();
    hiddenModals.push(inner);
  }
}

function topmostEntry(): OpenModal | undefined {
  return openModals.filter((m) => m.el.open).at(-1);
}

/** The topmost Psi modal that is still open. One closed from outside whose
 * `close` event has not arrived yet is skipped, so it blocks nobody. */
export function topmostOpenModal(): HTMLDialogElement | null {
  return topmostEntry()?.el ?? null;
}

const MODAL = "dialog:modal";

export function isPsiModal(el: Element): boolean {
  return openModals.some((m) => m.el === el);
}

/** Whether `el` is an open native modal; false in a test DOM without the selector. */
export function isModal(el: Element): boolean {
  try {
    return el.matches(MODAL);
  } catch {
    return false;
  }
}

/** `root` and every open shadow root in it (D207). It visits each element, so it
 * is for a key press or an added node, never for a render. */
export function openRoots(root: ParentNode): ParentNode[] {
  const roots = [root];
  const hosts = root instanceof Element && root.shadowRoot ? [root.shadowRoot] : [];
  for (const el of root.querySelectorAll("*")) if (el.shadowRoot) hosts.push(el.shadowRoot);
  return roots.concat(...hosts.map(openRoots));
}

/** Open native modals that Psi did not open. One in a shadow root is not seen. */
function otherModals(doc: Document): Element[] {
  try {
    return [...doc.querySelectorAll(MODAL)].filter((el) => !isPsiModal(el));
  } catch {
    return []; // a test DOM without the selector
  }
}

/** D190: while a Psi modal is open, the modal that is really on top, which can
 * be another library's; null when no Psi modal is open. Everything under the
 * top one is inert and holds no focus, so the one with focus in it is on top.
 * With focus nowhere, one that was open before Psi's is under it. */
export function topmostModal(): HTMLDialogElement | null {
  const own = topmostEntry();
  if (!own) return null;
  const others = otherModals(own.el.ownerDocument);
  if (others.length === 0) return own.el;
  const focused = own.el.ownerDocument.activeElement?.closest(MODAL);
  const top = focused ? others.find((el) => el === focused) : others.filter((el) => !own.over.has(el)).at(-1);
  return (top as HTMLDialogElement | undefined) ?? own.el;
}

/** D192: whether a modal dialog is open in `doc`, Psi's or another's. A
 * `<dialog>` opened with `show()` is not one. D207: one in an open shadow root
 * is, so this is for a key press. */
export function hasOpenModal(doc: Document): boolean {
  return (
    openModals.some((m) => m.el.open && m.el.ownerDocument === doc) ||
    openRoots(doc).some((root) => [...root.querySelectorAll("dialog[open]")].some(isModal))
  );
}

/** D198: whether a modal is on top that does not hold `el`, which makes `el`
 * inert. Another library's counts too. */
export function isUnderModal(el: Element): boolean {
  const top = topmostModal();
  if (top) return !top.contains(el);
  const others = otherModals(el.ownerDocument);
  return others.length > 0 && !others.some((modal) => modal.contains(el));
}

/** D198: the nearest open Psi modal around `el`. */
export function modalAround(el: Element): Element | null {
  for (let at = el.closest("dialog"); at; at = at.parentElement?.closest("dialog") ?? null) {
    if (at.open && isPsiModal(at)) return at;
  }
  return null;
}
