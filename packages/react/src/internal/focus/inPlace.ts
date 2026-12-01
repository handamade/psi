// packages/react/src/internal/focus/inPlace.ts

/** D136, shared by ToastRegion and Tag (D153): a control in the item now at
 * the lost item's position (the new last, if it was last), passing over items
 * with nothing to focus — forward first, then back. `before` is the group as
 * it was before the removal, `now` as it is after; `lost` is the lost item or
 * an element inside it. Position counts the items ahead of the lost one that
 * survived. */
export function controlInPlace(
  before: readonly HTMLElement[],
  now: readonly HTMLElement[],
  lost: HTMLElement,
  controlIn: (item: HTMLElement) => HTMLElement | null,
): HTMLElement | null {
  if (now.length === 0) return null;
  const lostItem = before.find((t) => t.contains(lost)) ?? null;
  let start: number;
  if (lostItem?.isConnected) start = now.indexOf(lostItem);
  else if (lostItem) start = before.slice(0, before.indexOf(lostItem)).filter((t) => t.isConnected).length;
  else start = now.length - 1;
  start = Math.min(Math.max(start, 0), now.length - 1);
  const order = [...now.slice(start), ...now.slice(0, start).reverse()];
  for (const item of order) {
    const control = controlIn(item);
    if (control) return control;
  }
  return null;
}
