import { column, givenLabel, headerLabel } from "./columns";
import { MARKERS, type MarkerShape } from "./markers";
import type { Column, TypedTable } from "../types";

export type Slot = 1 | 2 | 3 | 4 | 5 | 6 | "muted";

export interface SeriesSpec {
  key: string;
  label: string;
  column: Column;
  slot: Slot;
  kind: "series" | "other" | "compare";
  shape: MarkerShape;
  /** Drawn as an outline in its colour: the ring, every muted mark. */
  hollow: boolean;
}

export interface SeriesOptions {
  series: string[];
  other?: string;
  compare?: string;
  labels?: Record<string, string>;
  /** For the `other` column when `labels` does not name it. */
  otherLabel?: string;
  /** Whether this chart can draw `compare` (not in a stacked chart). */
  allowCompare: boolean;
  /** Said in the warning when `compare` is dropped. */
  compareRule: string;
}

/** The marks a chart draws, in order: series 1 to 6, any extra series muted, then Other, then the comparison (D166). Pure: the warnings are returned for the component to log. */
export function buildSeries(data: TypedTable, opts: SeriesOptions): { specs: SeriesSpec[]; warnings: string[] } {
  if (opts.series.length === 0) throw new Error("Psi charts: a chart needs at least one series");
  const labels = opts.labels ?? {};
  const warnings: string[] = [];
  const extra = opts.series.slice(6);
  if (extra.length > 0) {
    warnings.push(
      `Psi charts: series past the sixth (${extra.map((k) => `"${k}"`).join(", ")}) are drawn muted. Colour tells six apart at most: group the rest as \`other\`, or label the marks directly.`,
    );
  }
  const specs: SeriesSpec[] = opts.series.map((key, i) => {
    const col = column(data, key);
    const shape = i < 6 ? MARKERS[i]! : "circle";
    return { key, label: headerLabel(col, labels), column: col, slot: i < 6 ? ((i + 1) as Slot) : "muted", kind: "series", shape, hollow: i >= 6 || shape === "ring" };
  });
  if (opts.other) {
    const col = column(data, opts.other);
    specs.push({ key: col.key, label: givenLabel(labels, col.key) ?? opts.otherLabel ?? "Other", column: col, slot: "muted", kind: "other", shape: "circle", hollow: true });
  }
  if (opts.compare) {
    if (opts.series.length !== 1 || !opts.allowCompare) {
      warnings.push(`Psi charts: \`compare\` ("${opts.compare}") ${opts.compareRule}. It is left out of the plot and kept in the table.`);
    } else {
      const col = column(data, opts.compare);
      specs.push({ key: col.key, label: headerLabel(col, labels), column: col, slot: "muted", kind: "compare", shape: "circle", hollow: true });
    }
  }
  const scale = specs[0]!.column;
  const odd = specs.find((s) => s.column.kind !== scale.kind || (scale.kind === "money" && s.column.currency !== scale.currency));
  if (odd) {
    const what = (c: Column) => `"${c.key}" (${c.kind === "money" ? c.currency : c.kind})`;
    warnings.push(`Psi charts: ${what(scale)} and ${what(odd.column)} share one value axis, and it is written for "${scale.key}". Draw them in two charts.`);
  }
  return { specs, warnings };
}

export function slotName(slot: Slot): "s1" | "s2" | "s3" | "s4" | "s5" | "s6" | "muted" {
  return slot === "muted" ? "muted" : (`s${slot}` as const);
}

/** What a keyboard move speaks: "Mar 2026: Rent €900.00, Food €340.00, total €1,240.00". */
export function readoutText(title: string, rows: { label: string; value: string }[], total?: { label: string; value: string }): string {
  return `${title}: ${[...rows, ...(total ? [total] : [])].map((r) => `${r.label} ${r.value}`).join(", ")}`;
}
