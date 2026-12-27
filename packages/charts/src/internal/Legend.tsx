import type { ReactNode } from "react";
import { cx } from "./cx";
import { markerPath } from "./markers";
import { slotName, type SeriesSpec } from "./series";
import styles from "./chart.module.css";

export interface LegendItem {
  spec: SeriesSpec;
  mark: "bar" | "line";
}

/** A key shaped like its mark: a bar's swatch (outlined for a comparison), or a line with its marker (dashed for a comparison). */
export function MarkKey({ spec, mark }: LegendItem) {
  const slot = styles[slotName(spec.slot)];
  const compare = spec.kind === "compare";
  return (
    <svg className={styles.key} width={16} height={12} viewBox="0 0 16 12" aria-hidden="true">
      {mark === "bar" ? (
        <rect x={2} y={2} width={12} height={8} rx={2} className={compare ? cx(styles.hollow, styles.stroke, slot) : cx(styles.fill, slot)} />
      ) : (
        <>
          <line x1={0} x2={16} y1={6} y2={6} className={cx(styles.line, styles.stroke, slot, compare && styles.dashed)} />
          <path d={markerPath(spec.shape, 8, 6, 3)} className={spec.hollow ? cx(styles.hollow, styles.stroke, slot) : cx(styles.marker, styles.fill, slot)} />
        </>
      )}
    </svg>
  );
}

/** A key beside each word. `role="list"`: Safari drops the role of a list drawn without bullets. */
export function LegendList({ items }: { items: { id: string; mark: ReactNode; label: string }[] }) {
  return (
    <ul role="list" className={styles.legend}>
      {items.map(({ id, mark, label }) => (
        <li key={id}>
          {mark}
          {label}
        </li>
      ))}
    </ul>
  );
}

export function Legend({ items }: { items: LegendItem[] }) {
  return <LegendList items={items.map((item) => ({ id: item.spec.key, mark: <MarkKey {...item} />, label: item.spec.label }))} />;
}

/** The tooltip's content: the category, then each value with its key, then the total. Hidden from assistive tech by PointTooltip; the readout says the same. */
export function TipContent({ title, rows, total, mark }: { title: string; rows: { spec: SeriesSpec; value: string }[]; total?: { label: string; value: string }; mark: "bar" | "line" }) {
  return (
    <div className={styles.tip}>
      <span>{title}</span>
      {rows.map((r) => (
        <span key={r.spec.key} className={styles.tipRow}>
          <MarkKey spec={r.spec} mark={mark} />
          <strong>{r.value}</strong>
          <span>{r.spec.label}</span>
        </span>
      ))}
      {total ? (
        <span className={styles.tipRow}>
          <strong>{total.value}</strong>
          <span>{total.label}</span>
        </span>
      ) : null}
    </div>
  );
}
