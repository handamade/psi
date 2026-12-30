import { useEffect } from "react";
import type { RefObject } from "react";
import { placeAtCorner, placeBeside } from "./placeBeside.js";
import { aimAt, layoutRect } from "./popupOrigin.js";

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

/** What places a popup in the stylesheets, and what placeSide and placeCorner set. */
const CSS_PLACEMENT = ["position-area", "position-try-fallbacks"];
const SCRIPT_PLACEMENT = ["position", "left", "top", "right", "bottom", "max-block-size", "margin-top"];

/** Firefox 151 mirrors a popup whose direction is not the page's, for any
 * `position-area`, "left" and "right" included: a right-to-left part of a
 * left-to-right page had its popups at the far edge of the window (D218).
 * `-moz-appearance` is how it is told from browsers that place it right. */
function isMirrored(popover: HTMLElement): boolean {
  if (!CSS.supports("-moz-appearance", "none")) return false;
  const { body } = popover.ownerDocument;
  return getComputedStyle(popover).direction !== getComputedStyle(body).direction;
}

interface Options {
  popoverRef: RefObject<HTMLElement | null>;
  anchorRef: RefObject<HTMLElement | null>;
  open: boolean;
  placement: PopupPlacement | PopupSide;
  /** Make the popup at least as wide as its anchor (D130). */
  matchWidth?: boolean;
  /** At a side, below the anchor floor: start level with the anchor, not centred
   * on it (D204). The stylesheet says the same with `position-area`. */
  alignStart?: boolean;
}

/** What sits between the height a popup's `max-block-size` caps and the edge of
 * the room it is placed in, in px: its block margins, and its padding and border
 * when its height leaves them out. */
function blockChrome(el: HTMLElement): number {
  const cs = getComputedStyle(el);
  const px = (v: string) => Number.parseFloat(v) || 0;
  const margins = px(cs.marginTop) + px(cs.marginBottom);
  if (cs.boxSizing === "border-box") return margins;
  return margins + px(cs.paddingTop) + px(cs.paddingBottom) + px(cs.borderTopWidth) + px(cs.borderBottomWidth);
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
  const { width, height } = layoutRect(popover);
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

/** The fallback for a corner (D198). The popup must be showing. */
function placeCorner(popover: HTMLElement, anchor: HTMLElement, placement: PopupPlacement) {
  // As in placeSide: measured without the last cap, and its scroll kept.
  const { scrollTop } = popover;
  popover.style.maxBlockSize = "";
  const { width, height } = layoutRect(popover);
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

/** Declares which control a popup belongs to: `anchor-name` on the one and
 * `position-anchor` on the other. Harmless where unsupported.
 *
 * Call it before the hook that shows the popup (`useAnchoredPopup`). A popup that
 * mounts open, as every Tooltip does, was shown first and got its anchor after, so
 * the browser placed it a second time, by then in its first frame. Firefox keeps
 * the style of the frame in which a fallback placed a box: the hint was drawn, but
 * getComputedStyle() said `opacity: 0` for as long as it was open, and a test
 * found it unseen. */
export function useAnchorName({ popoverRef, anchorRef, anchorName }: Pick<Options, "popoverRef" | "anchorRef"> & { anchorName: string }) {
  useEffect(() => {
    const anchor = anchorRef.current;
    const popover = popoverRef.current;
    if (!anchor || !popover) return;
    anchor.style.setProperty("anchor-name", anchorName);
    popover.style.setProperty("position-anchor", anchorName);
  }, [popoverRef, anchorRef, anchorName]);
}

/** Placement for an anchored popup (D53; moved out of Menu by D130).
 *
 * Above the anchor floor CSS positions the popover, from what `useAnchorName`
 * declared. Below it, a top-layer
 * element's containing block is the viewport — there is no declarative way to
 * place it near its anchor — so this sets `inset` from the anchor's rect and
 * keeps it current. Above the floor it runs for one case only, a popup that
 * Firefox mirrors (D218), and is deletable once the floor rises and that is
 * mended.
 *
 * The fallback flips and slides as CSS does above the floor, and caps a popup
 * taller than the room on both sides (D186, D198, placeBeside.ts). It measures
 * the popup, so call this after the hook that shows it (`useAnchoredPopup`), and
 * it runs again when the popup or its anchor changes size. Every corner does so
 * since D211; until then only Popover's did.
 *
 * It also says where the popup grows from (D231), once it has its place, and again
 * as it closes: a scroll may have turned it over since.
 *
 * `matchWidth` (D130): `min-inline-size: anchor-size(width)` where
 * `anchor-size()` is supported, the anchor's measured width elsewhere. */
export function usePopupPlacement({
  popoverRef,
  anchorRef,
  open,
  placement,
  matchWidth = false,
  alignStart = false,
}: Options) {
  // The declarative width, where anchor-size() exists.
  useEffect(() => {
    const popover = popoverRef.current;
    if (!popover || !matchWidth || !supportsAnchorSize()) return;
    popover.style.setProperty("min-inline-size", "anchor-size(width)");
    return () => {
      popover.style.removeProperty("min-inline-size");
    };
  }, [popoverRef, matchWidth]);

  // Fallback branch: below the anchor floor, where Firefox gets the place wrong,
  // and for matchWidth where anchor-size() is missing.
  useEffect(() => {
    const anchor = anchorRef.current;
    const popover = popoverRef.current;
    if (!open || !anchor || !popover) return;
    const mirrored = supportsAnchor() && isMirrored(popover);
    const placeByScript = !supportsAnchor() || mirrored;
    const sizeByScript = matchWidth && !supportsAnchorSize();
    if (!placeByScript && !sizeByScript) return;
    // The caller may have an inline style of its own for one of these.
    const before = mirrored
      ? [...CSS_PLACEMENT, ...SCRIPT_PLACEMENT].map((name) => [name, popover.style.getPropertyValue(name)] as const)
      : [];
    if (mirrored) for (const name of CSS_PLACEMENT) popover.style.setProperty(name, "none");

    const place = () => {
      // The width first: the place depends on it.
      if (sizeByScript) popover.style.minInlineSize = `${anchor.getBoundingClientRect().width}px`;
      if (!placeByScript) return;
      if (isSide(placement)) placeSide(popover, anchor, placement, alignStart);
      else placeCorner(popover, anchor, placement);
    };

    // A capped popup scrolls inside itself. Placing it again would move that
    // scroll, which fires the event again.
    const onScroll = (event: Event) => {
      if (event.target instanceof Node && popover.contains(event.target)) return;
      place();
    };

    place();
    // The anchor is drawn smaller while the panel or the dialog around it opens
    // (D231): once more when that has its size.
    let showing = true;
    const around = anchor.closest<HTMLElement>("[popover], dialog")?.getAnimations?.() ?? [];
    if (around.length > 0) void Promise.allSettled(around.map((one) => one.finished)).then(() => showing && place());
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", place);
    const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(place) : null;
    observer?.observe(popover);
    observer?.observe(anchor);
    return () => {
      showing = false;
      observer?.disconnect();
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", place);
      // The next time it may read the page's way, and be the stylesheet's.
      for (const [name, value] of before) popover.style.setProperty(name, value);
    };
  }, [open, placement, matchWidth, alignStart, popoverRef, anchorRef]);

  // Last, or the popup would not have its place yet. Its cleanup runs before the
  // effect that hides the popup.
  useEffect(() => {
    const anchor = anchorRef.current;
    const popover = popoverRef.current;
    if (!open || !anchor || !popover) return;
    aimAt(popover, anchor);
    return () => aimAt(popover, anchor);
  }, [open, placement, popoverRef, anchorRef]);
}
