import { useEffect } from "react";
import type { RefObject } from "react";
import { placeAtCorner, placeBeside } from "./placeBeside.js";

/** Where a popup sits against its anchor. "-start" and "-end" are logical:
 * "-start" lines the popup up with the anchor's inline-start edge. */
export type PopupPlacement = "bottom-start" | "bottom-end" | "top-start" | "top-end";

/** One side of the anchor, centred on it (D186). "start" and "end" follow the
 * anchor's reading direction; "left" and "right" never do. */
export type PopupSide = "top" | "bottom" | "left" | "right" | "start" | "end";

const isSide = (placement: PopupPlacement | PopupSide): placement is PopupSide => !placement.includes("-");

/** True when the browser can place the popover declaratively. Above this
 * floor the placement is CSS's and the fallback branch below is inert. */
function supportsAnchor(): boolean {
  return typeof CSS !== "undefined" && CSS.supports("anchor-name", "--x");
}

/** True when `anchor-size()` is usable in a sizing property. */
function supportsAnchorSize(): boolean {
  return typeof CSS !== "undefined" && CSS.supports("min-inline-size", "anchor-size(width)");
}

interface Options {
  popoverRef: RefObject<HTMLElement | null>;
  anchorRef: RefObject<HTMLElement | null>;
  open: boolean;
  placement: PopupPlacement | PopupSide;
  anchorName: string;
  /** Make the popup at least as wide as its anchor (D130). */
  matchWidth?: boolean;
  /** At a corner, below the anchor floor: flip and slide to stay in the window,
   * as CSS does above it, and place again when a size changes (D198). */
  fit?: boolean;
  /** At a side, below the anchor floor: start level with the anchor, not centred
   * on it (D204). The stylesheet says the same with `position-area`. */
  alignStart?: boolean;
}

/** The block-axis margin, padding and border of an element, in px: what sits
 * between its content box and the edge of the room it is placed in. */
function blockChrome(el: HTMLElement): number {
  const cs = getComputedStyle(el);
  const px = (v: string) => Number.parseFloat(v) || 0;
  return (
    px(cs.marginTop) + px(cs.marginBottom) +
    px(cs.paddingTop) + px(cs.paddingBottom) +
    px(cs.borderTopWidth) + px(cs.borderBottomWidth)
  );
}

/** The fallback for a side (D186). The popup must be showing: a hidden one
 * measures 0. */
function placeSide(popover: HTMLElement, anchor: HTMLElement, placement: PopupSide, alignStart: boolean) {
  // Cleared first, so a cap from a previous pass is not measured. That lets the
  // box inside grow and forget how far it was scrolled, so it is put back.
  const inner = popover.firstElementChild;
  const scrolled = inner?.scrollTop ?? 0;
  const { scrollTop } = popover;
  popover.style.maxBlockSize = "";
  if (alignStart) popover.style.marginTop = "";
  const { width, height } = popover.getBoundingClientRect();
  const cs = getComputedStyle(popover);
  const px = (v: string) => Number.parseFloat(v) || 0;
  const doc = anchor.ownerDocument;
  const rtl = getComputedStyle(anchor).direction === "rtl";
  const side =
    placement === "start" ? (rtl ? "right" : "left") : placement === "end" ? (rtl ? "left" : "right") : placement;
  const placed = placeBeside({
    anchor: anchor.getBoundingClientRect(),
    side,
    width: width + px(cs.marginLeft) + px(cs.marginRight),
    height: height + px(cs.marginTop) + px(cs.marginBottom),
    alignStart,
    // Its top margin lifts it to line up beside the anchor. Under or over it, the
    // gap is the same on both sides.
    stackedHeight: alignStart ? height + 2 * px(cs.marginBottom) : undefined,
    // The window less its scrollbars, which is what `fixed` is placed in.
    view: {
      width: doc.documentElement.clientWidth || window.innerWidth,
      height: doc.documentElement.clientHeight || window.innerHeight,
    },
  });
  popover.style.position = "fixed";
  popover.style.left = `${placed.left}px`;
  popover.style.top = `${placed.top}px`;
  if (alignStart && (placed.side === "top" || placed.side === "bottom")) popover.style.marginTop = cs.marginBottom;
  if (placed.maxHeight !== undefined) {
    const chrome = cs.boxSizing === "border-box" ? 0 : blockChrome(popover);
    popover.style.maxBlockSize = `${Math.max(0, placed.maxHeight - chrome)}px`;
  }
  if (inner && scrolled) inner.scrollTop = scrolled;
  if (scrollTop) popover.scrollTop = scrollTop;
}

/** The fallback for a corner with `fit` (D198). The popup must be showing. */
function placeCorner(popover: HTMLElement, anchor: HTMLElement, placement: PopupPlacement) {
  // As in placeSide: measured without the last cap, and its scroll kept.
  const { scrollTop } = popover;
  popover.style.maxBlockSize = "";
  const { width, height } = popover.getBoundingClientRect();
  const cs = getComputedStyle(popover);
  const px = (v: string) => Number.parseFloat(v) || 0;
  const doc = anchor.ownerDocument;
  const rtl = getComputedStyle(anchor).direction === "rtl";
  const placed = placeAtCorner({
    anchor: anchor.getBoundingClientRect(),
    width: width + px(cs.marginLeft) + px(cs.marginRight),
    height: height + px(cs.marginTop) + px(cs.marginBottom),
    below: placement.startsWith("bottom"),
    alignRight: placement.endsWith("end") !== rtl,
    view: {
      width: doc.documentElement.clientWidth || window.innerWidth,
      height: doc.documentElement.clientHeight || window.innerHeight,
    },
  });
  Object.assign(popover.style, { position: "fixed", right: "auto", bottom: "auto" });
  popover.style.left = `${placed.left}px`;
  popover.style.top = `${placed.top}px`;
  if (placed.maxHeight !== undefined) {
    popover.style.maxBlockSize = `${Math.max(0, placed.maxHeight - blockChrome(popover))}px`;
  }
  if (scrollTop) popover.scrollTop = scrollTop;
}

/** Placement for an anchored popup (D53; moved out of Menu by D130).
 *
 * Above the anchor floor this hook only declares anchor-name /
 * position-anchor and lets CSS position the popover. Below it, a top-layer
 * element's containing block is the viewport — there is no declarative way to
 * place it near its anchor — so this sets `inset` from the anchor's rect and
 * keeps it current. That branch is dead code above the anchor floor and is
 * deletable outright once the floor rises.
 *
 * For a corner the fallback doesn't flip, unless `fit` is set (D198). It does keep the popup inside the
 * window on its own side (D131): when the room there is less than the popup's
 * CSS `max-block-size`, it caps the popup at the room. For a side it flips and
 * slides too (D186, placeBeside.ts), and measures again when the popup or its
 * anchor changes size.
 *
 * `matchWidth` (D130): `min-inline-size: anchor-size(width)` where
 * `anchor-size()` is supported, the anchor's measured width elsewhere. */
export function usePopupPlacement({
  popoverRef,
  anchorRef,
  open,
  placement,
  anchorName,
  matchWidth = false,
  fit = false,
  alignStart = false,
}: Options) {
  // Declare the anchor relationship. Harmless where unsupported.
  useEffect(() => {
    const anchor = anchorRef.current;
    const popover = popoverRef.current;
    if (!anchor || !popover) return;
    anchor.style.setProperty("anchor-name", anchorName);
    popover.style.setProperty("position-anchor", anchorName);
  }, [popoverRef, anchorRef, anchorName]);

  // The declarative width, where anchor-size() exists.
  useEffect(() => {
    const popover = popoverRef.current;
    if (!popover || !matchWidth || !supportsAnchorSize()) return;
    popover.style.setProperty("min-inline-size", "anchor-size(width)");
    return () => {
      popover.style.removeProperty("min-inline-size");
    };
  }, [popoverRef, matchWidth]);

  // Fallback branch: below the anchor floor, and for matchWidth where
  // anchor-size() is missing.
  useEffect(() => {
    const placeByScript = !supportsAnchor();
    const sizeByScript = matchWidth && !supportsAnchorSize();
    if (!open || (!placeByScript && !sizeByScript)) return;
    const anchor = anchorRef.current;
    const popover = popoverRef.current;
    if (!anchor || !popover) return;

    const place = () => {
      if (isSide(placement)) {
        if (placeByScript) placeSide(popover, anchor, placement, alignStart);
        return;
      }
      if (fit && placeByScript) {
        placeCorner(popover, anchor, placement);
        return;
      }
      const rect = anchor.getBoundingClientRect();
      if (sizeByScript) popover.style.minInlineSize = `${rect.width}px`;
      if (!placeByScript) return;

      const below = placement.startsWith("bottom");
      const alignEnd = placement.endsWith("end");
      // getBoundingClientRect() is always physical, but "-start"/"-end" are
      // logical: "-start" pins the left edge in LTR and the right edge in
      // RTL; "-end" is the mirror. Read direction off the anchor (the
      // natural place to ask, since it's the element the popup is anchored
      // to) and flip which physical edge we pin accordingly.
      const rtl = getComputedStyle(anchor).direction === "rtl";
      const pinRight = alignEnd !== rtl;
      popover.style.position = "fixed";
      // "auto", not "": the browser's own style for a popover is `inset: 0`, and
      // with both edges set the left and the top one win (D204).
      popover.style.top = below ? `${rect.bottom}px` : "auto";
      popover.style.bottom = below ? "auto" : `${window.innerHeight - rect.top}px`;
      popover.style.left = pinRight ? "auto" : `${rect.left}px`;
      popover.style.right = pinRight ? `${window.innerWidth - rect.right}px` : "auto";

      // D131: keep the popup inside the window on its own side. Read the CSS
      // cap with the inline one cleared, so a previous pass doesn't stick.
      popover.style.maxBlockSize = "";
      const cssCap = Number.parseFloat(getComputedStyle(popover).maxHeight);
      const room = (below ? window.innerHeight - rect.bottom : rect.top) - blockChrome(popover);
      if (Number.isFinite(cssCap) && room < cssCap) {
        popover.style.maxBlockSize = `${Math.max(0, room)}px`;
      }
    };

    // Where the popup's own size decides its place: at a side, and with `fit`.
    const measured = isSide(placement) || fit;
    // Such a popup scrolls inside itself when it is capped. Placing it again
    // would move that scroll, which fires the event again.
    const onScroll = (event: Event) => {
      if (measured && event.target instanceof Node && popover.contains(event.target)) return;
      place();
    };

    place();
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", place);
    const observer = measured && typeof ResizeObserver !== "undefined" ? new ResizeObserver(place) : null;
    observer?.observe(popover);
    observer?.observe(anchor);
    return () => {
      observer?.disconnect();
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", place);
    };
  }, [open, placement, matchWidth, fit, alignStart, popoverRef, anchorRef]);
}
