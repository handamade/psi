import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

afterEach(() => {
  cleanup();
});

// Polyfill dialog element methods for jsdom
if (!HTMLDialogElement.prototype.showModal) {
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute("open", "");
  };
}

// D149: as in browsers, close() fires `close` on a later task (never inside
// the call) and keeps the return value. jsdom 29 has no dialog methods at all.
if (!HTMLDialogElement.prototype.close) {
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement, returnValue?: string) {
    if (!this.hasAttribute("open")) return;
    this.removeAttribute("open");
    if (returnValue !== undefined) this.returnValue = returnValue;
    setTimeout(() => this.dispatchEvent(new Event("close")), 0);
  };
}

// D149: a browser closes the nearest open <dialog> after an uncancelled
// dialog-method submit, with the submitter's value. jsdom fires `submit`
// (with `submitter`) but closes nothing. Registered on the document, so it
// runs after React's root listeners and sees a consumer's preventDefault().
document.addEventListener("submit", (event) => {
  if (event.defaultPrevented) return;
  const form = event.target as HTMLFormElement;
  const submitter = (event as SubmitEvent).submitter as HTMLButtonElement | null;
  const method = (submitter?.getAttribute("formmethod") ?? form.getAttribute("method") ?? "").toLowerCase();
  if (method !== "dialog") return;
  event.preventDefault(); // jsdom would otherwise log "Form submission not implemented"
  const dialog = form.closest("dialog");
  if (dialog?.open) dialog.close(submitter?.value ?? "");
});

// Polyfill Popover API for jsdom (D53 — Menu). Mirrors the dialog polyfill
// above: enough surface for controlled open/close assertions, not a spec
// implementation. It dispatches `toggle` SYNCHRONOUSLY and implements neither
// light dismiss nor the mutual dismissal of popover="auto", so anything that
// depends on real dismissal ordering is invisible here — D58 was shipped
// because of exactly that gap. Those paths are covered by
// apps/storybook/vr/menu.interaction.spec.ts in a real browser; VR itself
// only takes screenshots and exercises no interaction.
if (!HTMLElement.prototype.showPopover) {
  HTMLElement.prototype.showPopover = function () {
    this.setAttribute("data-open", "");
    this.dispatchEvent(new Event("toggle"));
  };
}

if (!HTMLElement.prototype.hidePopover) {
  HTMLElement.prototype.hidePopover = function () {
    this.removeAttribute("data-open");
    this.dispatchEvent(new Event("toggle"));
  };
}

// jsdom's own stylesheet hides every `[popover]` and knows no :popover-open, so
// an open one would stay hidden from getByRole and from axe. This shows every
// popup the polyfill has opened (D186, D198; all of them since D208), so a test
// needs neither `{ hidden: true }` nor a style of its own.
const shown = document.createElement("style");
shown.textContent = "[popover][data-open] { display: block !important; }";
document.head.append(shown);

// Polyfill CSS.supports for jsdom (D53 — Menu placement). jsdom's CSS global
// has no `supports`, so usePopupPlacement's floor check throws unless one
// exists. Default to true (the CSS-anchor branch) so suites that don't
// exercise placement directly aren't forced to know about the fallback;
// useMenuPlacement.test.tsx overrides this per test to exercise both branches.
if (typeof CSS !== "undefined" && typeof CSS.supports !== "function") {
  CSS.supports = () => true;
}
