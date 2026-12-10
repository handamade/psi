/** Whether every segment fits at its natural width (D170). Pure, so the
 * arithmetic is tested apart from the DOM.
 *
 * `widths` are the segments' natural widths in order and `available` the
 * room inside the pill. With `fill` the segments share the room equally, so
 * they fit while the equal share holds the widest one.
 *
 * `collapsed` is the current state, and the hysteresis: the control collapses
 * as soon as the labels stop fitting, but comes back only with `margin` px to
 * spare, so a width on the boundary does not flicker between the two. */
export function segmentsFit(
  widths: readonly number[],
  available: number,
  { fill = false, collapsed = false, margin = 4 }: { fill?: boolean; collapsed?: boolean; margin?: number } = {},
): boolean {
  if (widths.length === 0) return true;
  const need = fill ? Math.max(...widths) * widths.length : widths.reduce((a, b) => a + b, 0);
  const room = collapsed ? available - margin : available;
  // Half a pixel of slack: widths are fractional, and a sum can land a hair
  // over a room it fits by layout.
  return need <= room + 0.5;
}
