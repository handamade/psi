/** Letters that are about twice as wide as the others: Chinese, Japanese, Korean. */
const WIDE = /[\u1100-\u115f\u2e80-\ua4cf\uac00-\ud7a3\uf900-\ufaff\uff00-\uff60]/;

/** How wide a letter is in the font of `el` (D226). Each is measured once; without a
 * canvas that needs no element, as in jsdom, every letter counts for one. */
export function letterWidths(el: Element): (letter: string) => number {
  const canvas = typeof OffscreenCanvas === "undefined" ? null : new OffscreenCanvas(1, 1).getContext("2d");
  if (canvas) {
    const { fontWeight, fontSize, fontFamily } = getComputedStyle(el);
    canvas.font = `${fontWeight} ${fontSize} ${fontFamily}`;
  }
  const known = new Map<string, number>();
  return (letter) => {
    let width = known.get(letter);
    if (width === undefined) {
      width = canvas ? canvas.measureText(letter).width : WIDE.test(letter) ? 2 : 1;
      known.set(letter, width);
    }
    return width;
  };
}

/** The items whose texts are the widest, letter by letter. The browser then lays these
 * few out: to do that, or to measure whole texts, for thousands would be felt. */
export function widestOf<Item>(items: readonly Item[], textOf: (item: Item) => string | undefined, widthOf: (letter: string) => number, most: number): Item[] {
  const kept: { item: Item; width: number }[] = [];
  for (const item of items) {
    let width = 0;
    for (const letter of textOf(item) ?? "") width += widthOf(letter);
    if (width === 0 || (kept.length === most && width <= kept[0].width)) continue;
    if (kept.length === most) kept.shift();
    // The least wide one first.
    const at = kept.findIndex((one) => one.width >= width);
    kept.splice(at === -1 ? kept.length : at, 0, { item, width });
  }
  return kept.map((one) => one.item);
}
