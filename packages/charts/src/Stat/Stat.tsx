import { Text } from "@handamade/psi-react";
import { column, isMissing, numberAt } from "../internal/columns";
import { cx } from "../internal/cx";
import { formatCell, showsAsZero } from "../internal/format";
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
  /** After the change. @default "vs previous period" */
  compareLabel?: string;
  /** For every number. Unset: the runtime's default locale. */
  locale?: string;
  /** On the root. */
  className?: string;
}

const CHANGE: Column = { key: "change", kind: "percent", signed: true };

/** One headline figure, formatted from its column (D166), with an optional signed change: an arrow, the difference, the percent change and `compareLabel`. Tone comes from --psi-chart-up and --psi-chart-down; the sign and the arrow carry the direction without colour. */
export function Stat({ data, label, field, compare, goodDirection = "up", compareLabel = "vs previous period", locale, className }: StatProps) {
  const col = column(data, field);
  // Looked up for its errors: an unknown compare key throws here, as an unknown field does.
  if (compare) column(data, compare);
  const row = data.rows[0] ?? {};
  let delta: { tone: "good" | "bad" | "neutral"; arrow: string; text: string } | null = null;
  if (compare && !isMissing(row, field) && !isMissing(row, compare)) {
    const now = numberAt(row, field);
    const before = numberAt(row, compare);
    // A difference that shows as zero is zero, so float noise such as (0.1 + 0.2) − 0.3 never turns "0.0%" green.
    const diff = showsAsZero(now - before, col) ? 0 : now - before;
    const pct = before === 0 ? null : (diff / Math.abs(before)) * 100;
    const tone = diff === 0 ? "neutral" : diff > 0 === (goodDirection === "up") ? "good" : "bad";
    delta = {
      tone,
      arrow: diff > 0 ? "▲" : diff < 0 ? "▼" : "=",
      text: `${formatCell(diff, { ...col, signed: true }, locale)}${pct === null ? "" : ` (${formatCell(pct, CHANGE, locale)})`} ${compareLabel}`,
    };
  }
  return (
    <div className={cx(styles.stat, className)}>
      <Text as="span" size={12} tone="secondary">{label}</Text>
      <p className={styles.statValue}>{formatCell(row[field] ?? null, col, locale)}</p>
      {delta ? (
        <p className={styles.delta} data-tone={delta.tone}>
          <span aria-hidden="true">{delta.arrow} </span>
          {delta.text}
        </p>
      ) : null}
    </div>
  );
}
