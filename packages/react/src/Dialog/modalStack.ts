// packages/react/src/Dialog/modalStack.ts

/** D149, D152: the open Psi modals, in the order Psi called showModal() on
 * them, so the last open one is on top. Kept by the calls themselves, so it
 * never waits for an effect to re-run. */
const openModals: HTMLDialogElement[] = [];

export function forgetModal(el: HTMLDialogElement): void {
  const i = openModals.indexOf(el);
  if (i !== -1) openModals.splice(i, 1);
}

/** showModal(), and put the element on top of the stack. */
export function showModalTracked(el: HTMLDialogElement): void {
  el.showModal();
  forgetModal(el);
  openModals.push(el);
}

/** Take the element off the stack, then close() it. */
export function closeTracked(el: HTMLDialogElement): void {
  forgetModal(el);
  el.close();
}

/** The topmost Psi modal that is still open. One closed from outside whose
 * `close` event has not arrived yet is skipped, so it blocks nobody. */
export function topmostOpenModal(): HTMLDialogElement | null {
  for (let i = openModals.length - 1; i >= 0; i -= 1) {
    if (openModals[i].open) return openModals[i];
  }
  return null;
}
