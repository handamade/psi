import { Text } from "@handamade/psi-react";
import { useId, type Ref } from "react";
import { checkData } from "../internal/checkData";
import { cellAt, column, isMissing, numberAt } from "../internal/columns";
import { cx } from "../internal/cx";
import { formatCell } from "../internal/format";
import { useChartFormats, useChartWords } from "../internal/useChartSettings";
import { useDevWarnings } from "../internal/useDevWarnings";
import type { Column, TypedTable } from "../types";
import styles from "../internal/chart.module.css";

export interface StatProps {
  /** Row 0 holds the figure (and the comparison). */
  data: TypedTable;
  /** Above the figure. */
  label: string;
  /** The figure's column. */
  field: string;
  /** The column to compare with, such as last month. */
  compare?: string;
  /** Whether a rise is good news (income) or bad (spending). @default "up" */
  goodDirection?: "up" | "down";
  /** After the change. Unset: `PsiProvider words.charts`, then English. @default "vs previous period" */
  compareLabel?: string;
  /** For every number. Unset: `PsiProvider formats.locale`, then the runtime's default locale. */
  locale?: string;
  /** On the root. */
  className?: string;
  /** Forwarded ref to the root (D208). */
  ref?: Ref<HTMLDivElement>;
}

const CHANGE: Column = { key: "change", kind: "percent", signed: true };

/** One headline figure, formatted from its column (D166), with an optional signed change: an arrow, the difference, the percent change and `compareLabel`. Tone comes from --psi-chart-up and --psi-chart-down; the sign and the arrow carry the direction without colour. A group named by its label.
 *
 * Changed in 0.47.0: in compact density (`data-psi-density="compact"`) the figure is 18/28, not 24/32. */
export function Stat({ data, label, field, compare, goodDirection = "up", compareLabel, locale, className, ref }: StatProps) {
  const labelId = useId();
  const formats = useChartFormats(locale);
  const words = useChartWords({ compareLabel });
  useDevWarnings(checkData(data, [field]));
  const col = column(data, field);
  // Looked up for its errors: an unknown compare key throws here, as an unknown field does.
  if (compare) column(data, compare);
  const row = data.rows[0] ?? {};
  let delta: { tone: "good" | "bad" | "neutral"; arrow: string; text: string } | null = null;
  if (compare && !isMissing(row, field) && !isMissing(row, compare)) {
    const now = numberAt(row, field);
    const before = numberAt(row, compare);
    // A difference that shows as zero is zero, so float noise such as (0.1 + 0.2) − 0.3 never turns "0.0%" green.
    const written = (n: number) => formatCell(n, { ...col, signed: true }, formats);
    const diff = written(now - before) === written(0) ? 0 : now - before;
    const pct = before === 0 ? null : (diff / Math.abs(before)) * 100;
    const tone = diff === 0 ? "neutral" : diff > 0 === (goodDirection === "up") ? "good" : "bad";
    delta = {
      tone,
      arrow: diff > 0 ? "▲" : diff < 0 ? "▼" : "=",
      text: `${written(diff)}${pct === null ? "" : ` (${formatCell(pct, CHANGE, formats)})`} ${words.compareLabel}`,
    };
  }
  return (
    <div ref={ref} className={cx(styles.stat, className)} role="group" aria-labelledby={labelId}>
      <Text as="span" id={labelId} size={12} tone="secondary">{label}</Text>
      <p className={styles.statValue}>{formatCell(cellAt(row, field), col, formats)}</p>
      {delta ? (
        <p className={styles.delta} data-tone={delta.tone}>
          <span aria-hidden="true">{delta.arrow} </span>
          {delta.text}
        </p>
      ) : null}
    </div>
  );
}
