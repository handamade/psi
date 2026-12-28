// The toasts of a region as things with a place (D232): a pile, the way from one
// place to the next, and a picture of each that leaves. The DOM only; React's part
// is in useToastStack.ts, the look in toast.module.css.
import { isUnderModal } from "../Dialog/modalStack.js";
import { markTall } from "./useTallStack.js";
import styles from "./toast.module.css";

const TOAST = "[data-psi-toast]";
/** How far behind the front one a toast lies: 1, 2, or 3 for the third and all after it, which do not show. */
const DEPTH = "data-psi-toast-depth";
/** A toast of a pile that is open. */
const OPEN = "data-psi-toast-open";
/** The element with the pictures of those that leave; in the region only while there is one. */
export const LEAVING = "data-psi-toast-leaving";

/** What stays free above and below a toast that is scrolled to: the region's padding. */
export const ROOM = 16;

/** Cuts nothing off, the shadow included. */
const WHOLE = "inset(-64px)";

/** What a toast looks like at this moment, on its way or not. */
interface Drawn {
  /** px from the place it goes to. */
  y: number;
  scale: string;
  opacity: string;
  clip: string;
  depth: string | null;
}

/** Where the layout has a toast, in the window. */
interface Place {
  /** From the top of what the region scrolls. */
  offset: number;
  top: number;
  left: number;
  width: number;
  height: number;
}

/** One that goes, as it was drawn, and its picture. */
type Leaving = Place & Drawn & { copy: HTMLElement };

/** When a toast was last shown, or undefined for one that is never covered. */
export type ShownAt = (toast: Element) => number | undefined;

export interface ToastStack {
  /** Folds and opens, then lets every toast travel from where it is drawn to its new place. */
  arrange: (moves?: boolean) => void;
  /** Opens the pile this toast is in, or every pile; says whether there was one to
   * open. One that is alone is remembered: what comes next does not cover it. */
  open: (toast: Element | "all") => boolean;
  close: () => void;
  /** Whether this point of the window is in a pile that is open, where its toasts
   * will stand: one may still be on its way, and there is a gap between two. */
  holds: (x: number, y: number) => boolean;
  /** Whether a pile is open. */
  isOpen: () => boolean;
  /** Called while a toast that goes is still in the page. */
  leave: (toast: HTMLElement) => void;
  stop: () => void;
}

const px = (value: string | undefined) => parseFloat(value ?? "") || 0;

function drawn(el: HTMLElement): Drawn {
  const now = getComputedStyle(el);
  return {
    y: px(now.translate?.split(" ")[1]),
    scale: now.scale,
    opacity: now.opacity,
    clip: now.clipPath,
    depth: el.getAttribute(DEPTH),
  };
}

export function toastStack(region: HTMLElement, shownAt: ShownAt): ToastStack {
  let places = new Map<HTMLElement, Place>();
  /** Each pile, the front toast first; a toast that is alone is a pile of one. */
  let piles: HTMLElement[][] = [];
  const opened = new Set<Element>();
  let allOpen = false;
  /** Those React is taking out, as they were drawn, until they are out. */
  const going = new Map<HTMLElement, Leaving>();

  const halves = () => [...region.children].filter((child) => !child.hasAttribute(LEAVING)) as HTMLElement[];
  const toastsOf = (half: HTMLElement) => [...half.children].filter((child) => child.matches(TOAST)) as HTMLElement[];

  /** The newest first. A toast goes behind one that was shown after it; one that
   * is never covered ends the pile, so the order on the screen stays the page's. */
  function pilesOf(half: HTMLElement): HTMLElement[][] {
    const found: HTMLElement[][] = [];
    let front = -Infinity;
    for (const toast of toastsOf(half).reverse()) {
      const at = shownAt(toast);
      if (at !== undefined && at < front) found.at(-1)!.push(toast);
      else {
        found.push([toast]);
        front = at ?? -Infinity;
      }
    }
    return found;
  }

  function fold(under: boolean) {
    for (const pile of piles) {
      const read = allOpen || pile.some((toast) => opened.has(toast));
      // One that comes while the pile is open belongs to it.
      if (read) for (const toast of pile) opened.add(toast);
      const covered = pile.length > 1 && !read && !under;
      const heights = covered ? pile.map((toast) => toast.offsetHeight) : [];
      pile.forEach((toast, i) => {
        toast.toggleAttribute(OPEN, pile.length > 1 && read);
        if (covered && i > 0) {
          toast.setAttribute(DEPTH, String(Math.min(i, 3)));
          toast.style.setProperty("--_toast-height", `${heights[i]}px`);
        } else if (toast.hasAttribute(DEPTH)) {
          toast.removeAttribute(DEPTH);
          toast.style.removeProperty("--_toast-height");
        }
      });
    }
  }

  const placesOf = (toasts: HTMLElement[]) => {
    const from = region.getBoundingClientRect();
    return new Map(
      toasts.map((toast) => {
        const { width, height } = getComputedStyle(toast);
        return [toast, {
          offset: toast.offsetTop,
          top: from.top + region.clientTop + toast.offsetTop - region.scrollTop,
          left: from.left + region.clientLeft + toast.offsetLeft - region.scrollLeft,
          width: px(width),
          height: px(height),
        }];
      }),
    );
  };

  /** Where the region is to be scrolled for this toast to be whole in view. */
  const inView = (toast: HTMLElement) => {
    const top = toast.offsetTop - ROOM;
    return Math.min(top, Math.max(region.scrollTop, top + toast.offsetHeight + 2 * ROOM - region.clientHeight));
  };

  /** Cuts a covered toast that is taller than the front one off behind it. */
  function clips(atBottom: boolean, next: Map<HTMLElement, Place>) {
    const cuts = new Map<HTMLElement, string>();
    for (const [front, ...behind] of piles) {
      for (const toast of behind) {
        if (!toast.hasAttribute(DEPTH)) continue;
        // How far its hidden edge is past the front one's.
        const lower = next.get(toast)!.top - next.get(front!)!.top;
        const over = atBottom ? lower + toast.offsetHeight - front!.offsetHeight : -lower;
        // 12px more, so that no corner shows beside the front one's round ones.
        if (over > -4) cuts.set(toast, atBottom ? `inset(-64px -64px ${over + 12}px)` : `inset(${over + 12}px -64px -64px)`);
      }
    }
    return cuts;
  }

  /** Puts each toast back where it was drawn, and lets CSS bring it over. */
  function travel(before: Map<HTMLElement, Drawn>, next: Map<HTMLElement, Place>, cuts: Map<HTMLElement, string>) {
    const off: HTMLElement[] = [];
    for (const [toast, was] of before) {
      const way = places.get(toast)!.top - next.get(toast)!.top;
      const uncut = was.clip === "none" ? "" : WHOLE;
      const cut = cuts.get(toast) ?? uncut;
      if (Math.abs(way) < 0.5 && toast.getAttribute(DEPTH) === was.depth && toast.style.clipPath === cut) continue;
      toast.style.transition = "none";
      toast.style.translate = `0 ${way + was.y}px`;
      toast.style.scale = was.scale;
      toast.style.opacity = was.opacity;
      if (cut) toast.style.clipPath = uncut ? was.clip : WHOLE;
      off.push(toast);
    }
    if (off.length === 0) return;
    void region.offsetHeight; // one layout, so that each starts from there
    for (const toast of off) {
      for (const property of ["transition", "translate", "scale", "opacity"]) toast.style.removeProperty(property);
      if (!toast.style.clipPath) continue;
      toast.style.clipPath = cuts.get(toast) ?? WHOLE;
      if (cuts.has(toast)) continue;
      // At rest there is no clip at all.
      const uncut = () => {
        if (toast.style.clipPath === WHOLE) toast.style.removeProperty("clip-path");
      };
      const moves = toast.getAnimations?.() ?? [];
      if (moves.length === 0) uncut();
      else void Promise.allSettled(moves.map((move) => move.finished)).then(uncut);
    }
  }

  function arrange(moves = true) {
    const [polite, assertive] = halves();
    if (!polite || !assertive) return;
    const toasts = [...toastsOf(polite), ...toastsOf(assertive)];
    piles = pilesOf(polite);
    if (toasts.length === 0 || region.getClientRects().length === 0) {
      places.clear();
      return;
    }
    const before = new Map(toasts.filter((toast) => moves && places.has(toast)).map((toast) => [toast, drawn(toast)]));
    fold(isUnderModal(region));
    markTall(region);
    let next = placesOf(toasts);
    const atBottom = !region.dataset.placement?.startsWith("top");
    // A stack that scrolls stays where it is around the toast with focus, the
    // front one of a pile, or the one in the middle.
    if (moves && before.size > 0 && region.scrollHeight > region.clientHeight) {
      const focused = (region.getRootNode() as Document | ShadowRoot).activeElement?.closest<HTMLElement>(TOAST);
      const reading = focused && before.has(focused) ? focused : undefined;
      const middle = region.scrollTop + region.clientHeight / 2;
      const off = (toast: HTMLElement) => Math.abs(places.get(toast)!.offset + toast.offsetHeight / 2 - middle);
      const still =
        reading ??
        piles.find((pile) => pile.length > 1 && before.has(pile[0]!))?.[0] ??
        [...before.keys()].reduce((nearest, toast) => (off(toast) < off(nearest) ? toast : nearest));
      region.scrollTop += next.get(still)!.offset - places.get(still)!.offset;
      // It came forward: whole into view, as the browser does on focus.
      if (reading && before.get(reading)!.depth && !reading.hasAttribute(DEPTH)) region.scrollTop = inView(reading);
      next = placesOf(toasts);
    }
    const cuts = clips(atBottom, next);
    if (moves) travel(before, next, cuts);
    else {
      for (const toast of toasts) {
        const cut = cuts.get(toast);
        if (cut) toast.style.clipPath = cut;
        else if (toast.style.clipPath !== WHOLE) toast.style.removeProperty("clip-path"); // WHOLE is on its way, and goes by itself
      }
    }
    places = next;
  }

  /** A copy, because the toast itself is gone for everyone else: React, focus, a
   * screen reader and the app's own tests. Taken while the toast is in the page. */
  function picture(toast: HTMLElement, was: Place & Drawn) {
    // An app's custom elements would start again in a copy, with all they do.
    // Copied into a document that runs nothing, each becomes a box of its size.
    const custom = [...toast.querySelectorAll<HTMLElement>("*")].filter((el) => el.localName.includes("-"));
    const doc = region.ownerDocument;
    const copy = (custom.length > 0 ? doc.implementation.createHTMLDocument("").importNode(toast, true) : toast.cloneNode(true)) as HTMLElement;
    [...copy.querySelectorAll("*")].filter((el) => el.localName.includes("-")).forEach((el, i) => {
      const { width, height } = custom[i]!.getBoundingClientRect();
      const box = doc.createElement("span");
      Object.assign(box.style, { display: "inline-block", flex: "none", width: `${width}px`, height: `${height}px` });
      el.replaceWith(box);
    });
    for (const el of [copy, ...copy.querySelectorAll("*")]) {
      const drawing = el.parentElement?.closest("svg"); // its gradients are found by id
      for (const { name } of [...el.attributes]) {
        if (name === "id" && drawing) continue;
        if (/^(id|name|autofocus|data-testid|data-psi-toast.*)$/.test(name) && name !== DEPTH) el.removeAttribute(name);
      }
    }
    for (const el of copy.querySelectorAll("iframe, object, embed, audio, video")) el.remove(); // each would load or play again
    copy.classList.add(styles.leaving!);
    Object.assign(copy.style, {
      top: `${was.top + was.y}px`,
      left: `${was.left}px`,
      width: `${was.width}px`,
      height: `${was.height}px`,
      scale: was.scale,
      opacity: was.opacity,
      clipPath: was.clip,
      transition: "none",
      translate: "none",
    });
    return copy;
  }

  function showLeaving() {
    const gone = [...going].filter(([toast]) => !toast.isConnected);
    going.clear();
    if (gone.length === 0) return;
    let layer = region.querySelector<HTMLElement>(`:scope > [${LEAVING}]`);
    if (!layer) {
      layer = region.ownerDocument.createElement("div");
      layer.setAttribute(LEAVING, "");
      layer.setAttribute("aria-hidden", "true");
      layer.setAttribute("inert", "");
      layer.className = styles.leavingLayer!;
      region.prepend(layer);
    }
    for (const [, { copy }] of gone) {
      layer.append(copy);
      const remove = () => {
        copy.remove();
        if (layer.childElementCount === 0) layer.remove();
      };
      const moves = copy.getAnimations();
      if (moves.length === 0) remove(); // reduced motion, or a region that is not shown
      else void Promise.allSettled(moves.map((move) => move.finished)).then(remove);
    }
  }

  // Sees every removal, whoever made it, before the next paint.
  const observer = new MutationObserver(() => {
    showLeaving();
    arrange();
  });
  observer.observe(region, { childList: true, subtree: true });
  // Text that wraps anew: the places are read again, and nothing travels.
  const settle = () => arrange(false);
  const view = region.ownerDocument.defaultView;
  let frame = 0;
  // In the next frame: folding changes the size that is being observed.
  const later = () => {
    view?.cancelAnimationFrame(frame);
    frame = view?.requestAnimationFrame(settle) ?? 0;
  };
  const resized = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(later);
  for (const half of halves()) resized?.observe(half);
  region.addEventListener("scroll", settle, { passive: true });
  view?.addEventListener("resize", later);
  // The browser scrolls to where a focused toast is drawn. One on its way would
  // then go on out of view, so it goes to its place at once.
  const onFocus = ({ target }: FocusEvent) => {
    const toast = (target as Element).closest<HTMLElement>(TOAST);
    if (!toast || !region.hasAttribute("data-psi-tall") || Math.abs(inView(toast) - region.scrollTop) < 1) return;
    for (const one of halves().flatMap(toastsOf)) one.getAnimations?.().forEach((move) => move.finish());
    region.scrollTop = inView(toast);
    settle();
  };
  region.addEventListener("focusin", onFocus);
  // Another library's modal, which nobody reports. Neither event bubbles.
  const onDialog = ({ target }: Event) => {
    if ((target as Element).localName === "dialog") arrange();
  };
  const DIALOG = ["toggle", "close"];
  for (const type of DIALOG) region.ownerDocument.addEventListener(type, onDialog, true);

  return {
    arrange,
    open(toast) {
      const asked = piles.filter((pile) => toast === "all" || pile.includes(toast as HTMLElement));
      const mine = asked.filter((pile) => pile.length > 1);
      if (toast === "all") allOpen = true;
      const closed = mine.some((pile) => !pile.some((one) => opened.has(one)));
      for (const one of asked.flat()) opened.add(one);
      if (closed) arrange();
      return mine.length > 0;
    },
    close() {
      if (opened.size === 0 && !allOpen) return;
      opened.clear();
      allOpen = false;
      arrange();
    },
    holds: (x, y) =>
      piles.some((pile) => {
        const on = pile.flatMap((toast) => (toast.hasAttribute(OPEN) ? (places.get(toast) ?? []) : []));
        if (on.length === 0) return false;
        const { left } = on[0]!;
        return (
          x >= left && x <= left + pile[0]!.offsetWidth &&
          y >= Math.min(...on.map((at) => at.top)) && y <= Math.max(...on.map((at, i) => at.top + pile[i]!.offsetHeight))
        );
      }),
    isOpen: () => piles.some((pile) => pile.length > 1 && pile.some((toast) => opened.has(toast))),
    leave(toast) {
      const place = places.get(toast);
      // In a hidden tab nothing would play, and the pictures would wait for its return.
      if (!place || !toast.getAnimations || region.ownerDocument.hidden) return;
      const was = drawn(toast);
      const { transform } = getComputedStyle(toast); // one that is still coming in
      const at = { ...place, ...was, y: was.y + (transform === "none" ? 0 : new DOMMatrixReadOnly(transform).m42) };
      going.set(toast, { ...at, copy: picture(toast, at) });
    },
    stop() {
      observer.disconnect();
      resized?.disconnect();
      region.removeEventListener("scroll", settle);
      region.removeEventListener("focusin", onFocus);
      view?.removeEventListener("resize", later);
      view?.cancelAnimationFrame(frame);
      for (const type of DIALOG) region.ownerDocument.removeEventListener(type, onDialog, true);
      region.querySelector(`:scope > [${LEAVING}]`)?.remove();
    },
  };
}
