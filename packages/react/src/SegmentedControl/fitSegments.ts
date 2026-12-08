/** How many leading segments fit, given what was measured (D170). Pure, so the
 * arithmetic is tested apart from the DOM.
 *
 * Returns the number of segments to show. `count` means every segment shows
 * and there is no More button; anything less means a More button follows the
 * shown ones. Fewer than two shown collapses to zero: one segment beside a More
 * button is not a choice between segments any more, so the button stands
 * alone. */
export interface FitInput {
  /** Natural width of each segment, in order. */
  widths: readonly number[];
  /** Width the segments and the More button may take together. */
  available: number;
  /** The More button's width with its own label ("More"). */
  moreWidth: number;
  /** What the button adds to a segment's width when it carries that segment's
   * label instead: its chevron and the gap before it. */
  chevronExtra: number;
  /** Index of the selected segment, or -1. When it is hidden the button carries
   * its label, so the button is as wide as that segment plus the chevron. */
  selected: number;
  /** Segments share the width equally (`fill`): a count fits while the equal
   * share is at least the widest shown segment. */
  fill: boolean;
}

export function fitSegments({
  widths,
  available,
  moreWidth,
  chevronExtra,
  selected,
  fill,
}: FitInput): number {
  const count = widths.length;
  if (count === 0) return 0;
  const fits = (shown: number, button: number) => {
    const room = available - button;
    if (fill) {
      let widest = 0;
      for (let i = 0; i < shown; i += 1) widest = Math.max(widest, widths[i]!);
      return widest * shown <= room + 0.5;
    }
    let sum = 0;
    for (let i = 0; i < shown; i += 1) sum += widths[i]!;
    return sum <= room + 0.5;
  };
  if (fits(count, 0)) return count;
  for (let shown = count - 1; shown >= 2; shown -= 1) {
    const button =
      selected >= shown
        ? Math.max(moreWidth, widths[selected]! + chevronExtra)
        : moreWidth;
    if (fits(shown, button)) return shown;
  }
  return 0;
}

/** Hysteresis: a segment comes back only once there is `margin` more room than
 * it needs, so a width on the boundary does not flicker between two counts. */
export function fitWithHysteresis(
  input: FitInput,
  previous: number,
  margin = 4,
): number {
  const next = fitSegments(input);
  if (next <= previous) return next;
  return Math.max(
    previous,
    fitSegments({ ...input, available: input.available - margin }),
  );
}
