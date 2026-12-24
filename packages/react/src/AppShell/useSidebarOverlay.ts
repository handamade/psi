import { useEffect, useLayoutEffect } from "react";
import type { RefObject } from "react";
import { hasOpenLightDismissPopover, hasOpenPsiPopover } from "../Dialog/escape.js";
import { hasOpenModal, subscribeModals, topmostOpenModal } from "../Dialog/modalStack.js";
import { useLatestRef } from "../internal/focus/focusReturn.js";

const FOCUSABLE =
  'a[href], button:not(:disabled), input:not(:disabled):not([type="hidden"]), select:not(:disabled), textarea:not(:disabled), summary, [tabindex]:not([tabindex="-1"])';

/** Focus the first control in `root` that takes it, or `root` itself. Tried and
 * not guessed: a control can be hidden by any rule of the app's own. */
function focusFirst(root: HTMLElement) {
  for (const el of root.querySelectorAll<HTMLElement>(FOCUSABLE)) {
    if (el.closest("[hidden], [inert]") || el.tabIndex === -1) continue;
    el.focus();
    if (el.ownerDocument.activeElement === el) return;
  }
  root.focus();
}

interface Options {
  /** The sidebar lies over the page: the window is narrow and it is open. */
  active: boolean;
  sidebarRef: RefObject<HTMLElement | null>;
  scrimRef: RefObject<HTMLElement | null>;
  onClose: () => void;
}

/** What makes a sidebar over the page modal (D188): the rest of the shell is
 * inert, focus goes in, and Escape asks to close. Focus goes back in AppShell's
 * own effect, which must come after this one: a layout effect's cleanup runs
 * before any new one, so the toggle is live again by then. */
export function useSidebarOverlay({ active, sidebarRef, scrimRef, onClose }: Options) {
  const onCloseRef = useLatestRef(onClose);

  useLayoutEffect(() => {
    const sidebar = sidebarRef.current;
    const shell = sidebar?.parentElement;
    if (!active || !sidebar || !shell) return;
    // On the elements and not in the render: the skip link is the app's. One
    // that is inert already stays the app's business.
    const covered = new Set<Element>();
    const cover = () => {
      for (const el of shell.children) {
        if (el === sidebar || el === scrimRef.current || el.hasAttribute("inert")) continue;
        el.setAttribute("inert", "");
        covered.add(el);
      }
    };
    const uncover = () => {
      for (const el of covered) el.removeAttribute("inert");
      covered.clear();
    };
    // A dialog inside `main` would be inert with it. While one is open it makes
    // the rest inert itself. It was shown inert, so the browser could not put
    // focus in it: do that here, and its own initialFocus still wins, after.
    const onModals = () => {
      const modal = topmostOpenModal();
      if (!modal) {
        cover();
        return;
      }
      const wasInert = modal.closest("[inert]") !== null;
      uncover();
      if (wasInert && !modal.contains(modal.ownerDocument.activeElement)) focusFirst(modal);
    };
    onModals();
    if (!topmostOpenModal() && !sidebar.contains(sidebar.ownerDocument.activeElement)) {
      focusFirst(sidebar);
    }
    const unsubscribe = subscribeModals(onModals);
    // A header or a skip link the app adds meanwhile.
    const observer = new MutationObserver(onModals);
    observer.observe(shell, { childList: true });
    return () => {
      unsubscribe();
      observer.disconnect();
      uncover();
    };
  }, [active, sidebarRef, scrimRef]);

  // On the document: focus may be nowhere, after a press on plain text.
  useEffect(() => {
    const sidebar = sidebarRef.current;
    if (!active || !sidebar) return;
    const doc = sidebar.ownerDocument;
    const onKeyDown = (event: KeyboardEvent) => {
      // An Escape has one job. Something above the sidebar takes it first: a
      // hint or a Menu prevents it, a dialog is open (in a shadow root too,
      // D207), or the browser will close a popover.
      if (event.key !== "Escape" || event.defaultPrevented || event.isComposing) return;
      if (hasOpenModal(doc) || doc.activeElement?.closest("dialog[open]")) return;
      if (hasOpenLightDismissPopover(sidebar) || hasOpenPsiPopover(sidebar)) return;
      event.preventDefault();
      onCloseRef.current();
    };
    doc.addEventListener("keydown", onKeyDown);
    return () => doc.removeEventListener("keydown", onKeyDown);
  }, [active, sidebarRef, onCloseRef]);
}

/** True for a click that takes this page somewhere: a plain press on a link
 * that opens here. A router prevents the click, so that is not asked. */
export function followsLink(event: {
  target: EventTarget;
  button: number;
  metaKey: boolean;
  ctrlKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
}): boolean {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return false;
  const link = event.target instanceof Element ? event.target.closest("a[href]") : null;
  if (!link || link.hasAttribute("download")) return false;
  const target = (link.getAttribute("target") ?? "").toLowerCase();
  return ["", "_self", "_parent", "_top"].includes(target);
}
