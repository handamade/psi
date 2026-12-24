/** The least the current page's name keeps before the first level goes too. */
const MIN_LAST = 120;

interface Path {
  /** Each level's own width, its separator included, from the first one. */
  widths: number[];
  /** The width of the "…" button, its separator included. */
  more: number;
  gap: number;
  room: number;
}

/** How many levels a path has to put behind its "…" button to fit (D204). They
 * go from the second one on; the first goes last, and the current page never. */
export function fitPath({ widths, more, gap, room }: Path): number {
  const count = widths.length;
  const last = count - 1;
  const fits = (cut: number, lastWidth: number) => {
    let total = cut > 0 ? more + gap : 0;
    for (let i = 0; i < last; i++) if (!isCut(i, cut, count)) total += widths[i] + gap;
    return total + lastWidth <= room + 0.5;
  };
  const middle = Math.max(0, count - 2);
  for (let cut = 0; cut <= middle; cut++) if (fits(cut, widths[last])) return cut;
  if (count < 2 || fits(middle, Math.min(widths[last], MIN_LAST))) return middle;
  return last;
}

/** Whether a level is one of the `cut`. */
export const isCut = (index: number, cut: number, count: number) =>
  cut >= count - 1 ? index < Math.min(cut, count - 1) : index >= 1 && index <= cut;
