import { useEffect, useLayoutEffect } from "react";
import type { RefObject } from "react";
import { hasOpenLightDismissPopover, hasOpenPsiPopover } from "../Dialog/escape.js";
import { hasOpenModal, isModal, openRoots, subscribeModals, topmostOpenModal } from "../Dialog/modalStack.js";
import { useLatestRef } from "../internal/focus/focusReturn.js";

const FOCUSABLE =
  'a[href], button:not(:disabled), input:not(:disabled):not([type="hidden"]), select:not(:disabled), textarea:not(:disabled), summary, [tabindex]:not([tabindex="-1"])';

/** The focused element in the tree `el` is in: a shadow root has its own. */
const activeAround = (el: Element) => (el.getRootNode() as Document | ShadowRoot).activeElement;

/** Focus the first control in `root` that takes it, or `root` itself. Tried and
 * not guessed: a control can be hidden by any rule of the app's own. */
function focusFirst(root: HTMLElement) {
  for (const el of root.querySelectorAll<HTMLElement>(FOCUSABLE)) {
    if (el.closest("[hidden], [inert]") || el.tabIndex === -1) continue;
    el.focus();
    if (activeAround(el) === el) return;
  }
  root.focus();
}

/** Whether `el` is inert, by an ancestor outside its shadow root too. */
function isInert(el: Element): boolean {
  if (el.closest("[inert]")) return true;
  const root = el.getRootNode();
  return root instanceof ShadowRoot && isInert(root.host);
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
    // D207: another library's modals in the shell. Nothing reports them, so the
    // observer below watches the attribute that opens a dialog.
    const theirs = new Set<HTMLElement>();
    // A dialog inside `main` would be inert with it. While one is open it makes
    // the rest inert itself. It was shown inert, so the browser could not put
    // focus in it: do that here, and its own initialFocus still wins, after.
    const onModals = () => {
      for (const el of theirs) if (!el.isConnected || !isModal(el)) theirs.delete(el);
      const modal = topmostOpenModal() ?? [...theirs].at(-1);
      if (!modal) {
        cover();
        return;
      }
      const wasInert = isInert(modal);
      uncover();
      if (wasInert && !modal.contains(activeAround(modal))) focusFirst(modal);
    };
    const observer = new MutationObserver((records) => {
      for (const { target, addedNodes } of records) {
        if (target instanceof HTMLDialogElement) theirs.add(target);
        for (const node of addedNodes) if (node instanceof Element) watch(node);
      }
      onModals();
    });
    /** Observe the shell once, each open shadow root in it, and what is open. */
    const watch = (root: Element) => {
      for (const tree of openRoots(root)) {
        if (tree === shell || tree instanceof ShadowRoot) {
          observer.observe(tree, { childList: true, subtree: true, attributes: true, attributeFilter: ["open"] });
        }
        for (const el of tree.querySelectorAll<HTMLElement>("dialog[open]")) theirs.add(el);
      }
      if (root instanceof HTMLDialogElement) theirs.add(root);
    };
    // Also a header or a skip link the app adds meanwhile.
    watch(shell);
    onModals();
    if (!topmostOpenModal() && theirs.size === 0 && !sidebar.contains(sidebar.ownerDocument.activeElement)) {
      focusFirst(sidebar);
    }
    const unsubscribe = subscribeModals(onModals);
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
      // hint or a Menu prevents it, a dialog is open, or the browser will close
      // a popover.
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
