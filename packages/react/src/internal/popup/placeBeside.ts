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
}

export interface Placed {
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
export function placeBeside({ anchor, width, height, side, view }: Options): Placed {
  const room: Record<PhysicalSide, number> = {
    top: anchor.top,
    bottom: view.height - anchor.bottom,
    left: anchor.left,
    right: view.width - anchor.right,
  };
  const beside = (s: PhysicalSide) => s === "left" || s === "right";
  const fits = (s: PhysicalSide) => room[s] >= (beside(s) ? width : height);

  const found = TRIES[side].find(fits);
  const at = found ?? (room.bottom > room.top ? "bottom" : "top");
  const middle = slide((anchor.top + anchor.bottom - height) / 2, height, view.height);
  if (at === "left") return { left: anchor.left - width, top: middle };
  if (at === "right") return { left: anchor.right, top: middle };

  const left = slide((anchor.left + anchor.right - width) / 2, width, view.width);
  const tall = found ? height : Math.max(0, Math.min(height, room[at]));
  const top = at === "top" ? anchor.top - tall : anchor.bottom;
  return found ? { left, top } : { left, top, maxHeight: tall };
}
