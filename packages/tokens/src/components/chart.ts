/** Chart tokens (--psi-chart-*), D162: the contract the charts package draws
 * with. The series alias the six per-theme dataSeries tokens; the roles alias
 * tokens Psi already gates. Every value names a theme colour, so D139 declares
 * the family again on every [data-psi-theme] element. */
export const chartVars: Record<string, string> = {
  "series-1": "var(--psi-data-series1)",
  "series-2": "var(--psi-data-series2)",
  "series-3": "var(--psi-data-series3)",
  "series-4": "var(--psi-data-series4)",
  "series-5": "var(--psi-data-series5)",
  "series-6": "var(--psi-data-series6)",
  // De-emphasised and comparison marks.
  muted: "var(--psi-fg-tertiary)",
  // Tick labels.
  axis: "var(--psi-fg-secondary)",
  grid: "var(--psi-border-faint)",
  // The zero line and a crosshair.
  baseline: "var(--psi-border-neutral)",
  // The ring around a dot, a hollow mark.
  surface: "var(--psi-bg-primary)",
  // Meaning, not series: pair each with a sign or an arrow (WCAG 1.4.1).
  up: "var(--psi-fg-success)",
  down: "var(--psi-fg-danger)",
  warning: "var(--psi-fg-warning)",
};
