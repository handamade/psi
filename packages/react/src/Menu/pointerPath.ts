interface Point {
  x: number;
  y: number;
}

/** How far back the triangle begins: a move's first pixels say little of where
 * it is going. */
const SLACK = 5;

/** Whether the pointer, which left a submenu's item at `from`, is on its way to
 * the submenu (D204): inside the triangle between there and the submenu's near
 * edge. The straight way to a lower entry leads over the items below the one it
 * came from, and they must not close it. */
export function isOnTheWay(
  from: Point,
  at: Point,
  submenu: { left: number; right: number; top: number; bottom: number },
): boolean {
  const toRight = from.x <= submenu.left;
  if (!toRight && from.x < submenu.right) return false;
  const edge = toRight ? submenu.left : submenu.right;
  const start = from.x + (toRight ? -SLACK : SLACK);
  const progress = (at.x - start) / (edge - start);
  if (progress <= 0 || progress > 1) return false;
  const top = from.y + (submenu.top - SLACK - from.y) * progress;
  const bottom = from.y + (submenu.bottom + SLACK - from.y) * progress;
  return at.y >= top && at.y <= bottom;
}
