import { scaleLinear } from "@visx/scale";
import { LinePath } from "@visx/shape";
import type { Ref } from "react";
import { checkData } from "../internal/checkData";
import { cellAt, column, isMissing, isPartialRow, numberAt, partialSuffix } from "../internal/columns";
import { cx } from "../internal/cx";
import { formatCell } from "../internal/format";
import { markerPath } from "../internal/markers";
import { useChartFormats, useChartWords } from "../internal/useChartSettings";
import { useDevWarnings } from "../internal/useDevWarnings";
import type { PartialLabels, TypedTable } from "../types";
import styles from "../internal/chart.module.css";

export interface SparklineProps {
  /** The rows. */
  data: TypedTable;
  /** Starts the accessible name: "{label}, from {first} in {when} to {last} in {when}", and "no value yet for {when}" when the current period has none. */
  label: string;
  /** The category column. */
  x: string;
  /** The value column. */
  y: string;
  /** The svg's width, in px. @default 120 */
  width?: number;
  /** The svg's height, in px. @default 32 */
  height?: number;
  /** For every number and date. Unset: `PsiProvider formats.locale`, then the runtime's default locale. */
  locale?: string;
  /** The words after an incomplete point's time in the name. Unset: `PsiProvider words.charts`, then English. @default { current: "so far", other: "part" } */
  partialLabels?: PartialLabels;
  /** On the `<svg>`. */
  className?: string;
  /** Forwarded ref to the `<svg>` (D208). */
  ref?: Ref<SVGSVGElement>;
}

const PAD = 6; // room for the r=4 dot and its 2px ring

/** A small inline trend (D166): the line muted, the latest point in series 1. `role="img"`, named from its first and last values. No table view: it is sized to sit inline, and its name carries its endpoints. */
export function Sparkline({ data, label, x, y, width = 120, height = 32, locale, partialLabels, className, ref }: SparklineProps) {
  const formats = useChartFormats(locale);
  const words = useChartWords({ partialLabels });
  useDevWarnings(checkData(data, [x]));
  const xCol = column(data, x);
  const yCol = column(data, y);
  const rows = data.rows;
  const present = rows.map((r, i) => ({ r, i })).filter(({ r }) => !isMissing(r, y));
  if (present.length === 0) {
    return <svg ref={ref} className={cx(styles.sparkline, className)} width={width} height={height} role="img" aria-label={words.noTrendLabel(label)} />;
  }
  const first = present[0]!;
  const last = present[present.length - 1]!;
  const vals = present.map(({ r }) => numberAt(r, y));
  const lo = Math.min(...vals);
  const hi = Math.max(...vals);
  const sx = scaleLinear<number>({ domain: [0, Math.max(1, rows.length - 1)], range: [PAD, width - PAD] });
  const sy = scaleLinear<number>({ domain: [lo, hi === lo ? lo + 1 : hi], range: [height - PAD, PAD] });
  const time = (i: number) => formatCell(cellAt(rows[i]!, x), xCol, formats);
  const trend = words.trendLabel({
    label,
    from: formatCell(cellAt(first.r, y), yCol, formats),
    fromTime: time(first.i),
    to: formatCell(cellAt(last.r, y), yCol, formats),
    toTime: time(last.i) + partialSuffix(data, last.i, words.partialLabels),
  });
  // The current period without a value has no dot: said, or the last full one reads as now.
  const current = data.partial?.current;
  const waiting = current !== undefined && rows[current] !== undefined && isMissing(rows[current], y);
  const name = waiting ? `${trend}, ${words.noValueLabel(time(current))}` : trend;
  const partial = isPartialRow(data, last.i);
  return (
    <svg ref={ref} className={cx(styles.sparkline, className)} width={width} height={height} role="img" aria-label={name}>
      <LinePath data={rows} x={(_, i) => sx(i)} y={(r) => sy(numberAt(r, y))} defined={(r) => !isMissing(r, y)} className={cx(styles.line, styles.stroke, styles.muted)} />
      <path d={markerPath("circle", sx(last.i), sy(numberAt(last.r, y)), 4)} className={partial ? cx(styles.hollow, styles.stroke, styles.s1) : cx(styles.marker, styles.fill, styles.s1)} />
    </svg>
  );
}
