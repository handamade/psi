/** A side of the anchor, in the page's own left and right. */
export type PhysicalSide = "top" | "bottom" | "left" | "right";

interface Options {
  /** The anchor's rect in the window. */
  anchor: { left: number; top: number; right: number; bottom: number };
  /** The popup's size, its margins included. */
  width: number;
  height: number;
  side: PhysicalSide;
  view: { width: number; height: number };
  /** Beside the anchor: start level with its top, not centred on it (D204). */
  alignStart?: boolean;
  /** The height above or below the anchor, where the margins differ (D204).
   * @default height */
  stackedHeight?: number;
}

export interface Placed {
  /** The side it went to; not set for a corner. */
  side?: PhysicalSide;
  left: number;
  top: number;
  /** Set when the popup is taller than the room above and below. */
  maxHeight?: number;
}

const TRIES: Record<PhysicalSide, PhysicalSide[]> = {
  top: ["top", "bottom"],
  bottom: ["bottom", "top"],
  left: ["left", "right", "top", "bottom"],
  right: ["right", "left", "top", "bottom"],
};

/** Keeps a popup `size` long inside a window `room` long, from its start edge. */
const slide = (start: number, size: number, room: number) => Math.max(0, Math.min(start, room - size));

/** Where a popup centred on one side of its anchor goes (D186): the fallback's
 * version of what `position-area` and `position-try-fallbacks` do for a
 * Tooltip. It takes the asked side, else the opposite one, else (for a side)
 * above and below, and slides along the anchor to stay in the window. Taller
 * than the room above and below, it is capped on the larger side. */
export function placeBeside({ anchor, width, height, side, view, alignStart = false, stackedHeight = height }: Options): Placed {
  const room: Record<PhysicalSide, number> = {
    top: anchor.top,
    bottom: view.height - anchor.bottom,
    left: anchor.left,
    right: view.width - anchor.right,
  };
  const beside = (s: PhysicalSide) => s === "left" || s === "right";
  const fits = (s: PhysicalSide) => room[s] >= (beside(s) ? width : stackedHeight);

  const found = TRIES[side].find(fits);
  const at = found ?? (room.bottom > room.top ? "bottom" : "top");
  const along = slide(alignStart ? anchor.top : (anchor.top + anchor.bottom - height) / 2, height, view.height);
  if (at === "left") return { side: at, left: anchor.left - width, top: along };
  if (at === "right") return { side: at, left: anchor.right, top: along };

  const left = slide((anchor.left + anchor.right - width) / 2, width, view.width);
  const tall = found ? stackedHeight : Math.max(0, Math.min(stackedHeight, room[at]));
  const top = at === "top" ? anchor.top - tall : anchor.bottom;
  return found ? { side: at, left, top } : { side: at, left, top, maxHeight: tall };
}

interface CornerOptions extends Pick<Options, "anchor" | "width" | "height" | "view"> {
  /** Under the anchor, or over it. */
  below: boolean;
  /** Lined up with the anchor's right edge, or its left. */
  alignRight: boolean;
}

/** Where a popup that hangs from one corner of its anchor goes (D198): the
 * fallback's version of a Popover's `position-area` and its fallbacks. It takes
 * the other side when only that has room, the other edge when only that fits,
 * and otherwise slides to stay in the window. Taller than the room above and
 * below, it is capped on the larger side. */
export function placeAtCorner({ anchor, width, height, below, alignRight, view }: CornerOptions): Placed {
  const above = anchor.top;
  const under = view.height - anchor.bottom;
  const asked = below ? under : above;
  const other = below ? above : under;
  const fits = Math.max(asked, other) >= height;
  // `>=` keeps the asked side when both are as large.
  const goesBelow = asked >= height || (!fits && asked >= other) ? below : !below;
  const tall = fits ? height : Math.max(0, goesBelow ? under : above);
  const top = goesBelow ? anchor.bottom : anchor.top - tall;

  const edges = alignRight ? [anchor.right - width, anchor.left] : [anchor.left, anchor.right - width];
  const left = edges.find((x) => x >= 0 && x + width <= view.width) ?? slide(edges[0], width, view.width);
  return fits ? { left, top } : { left, top, maxHeight: tall };
}
