/** Letters that are about twice as wide as the others: Chinese, Japanese, Korean. */
const WIDE = /[\u1100-\u115f\u2e80-\ua4cf\uac00-\ud7a3\uf900-\ufaff\uff00-\uff60]/g;

/** The items whose texts are likely the widest, by their length (D226): measuring each
 * of thousands would cost more than drawing the list. */
export function widestOf<Item>(items: readonly Item[], textOf: (item: Item) => string | undefined, most = 12): Item[] {
  const kept: { item: Item; length: number }[] = [];
  let least = 0;
  for (const item of items) {
    const text = textOf(item) ?? "";
    // A text counts for at most twice its length, so most are passed by at once.
    if (kept.length === most && text.length * 2 <= least) continue;
    const length = text.length + (text.match(WIDE)?.length ?? 0);
    if (length === 0 || (kept.length === most && length <= least)) continue;
    if (kept.length === most) kept.splice(kept.findIndex((one) => one.length === least), 1);
    kept.push({ item, length });
    least = Math.min(...kept.map((one) => one.length));
  }
  return kept.map((one) => one.item);
}
