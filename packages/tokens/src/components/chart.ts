/** Chart tokens (--psi-chart-*), D162: the contract the charts package draws
 * with. The series alias the six per-theme dataSeries tokens; the roles alias
 * tokens Psi already gates. Every value but title-font names a theme colour, so
 * D139 declares the family again on every [data-psi-theme] element. */
export const chartVars: Record<string, string> = {
  "series-1": "var(--psi-data-series1)",
  "series-2": "var(--psi-data-series2)",
  "series-3": "var(--psi-data-series3)",
  "series-4": "var(--psi-data-series4)",
  "series-5": "var(--psi-data-series5)",
  "series-6": "var(--psi-data-series6)",
  // De-emphasised, comparison and "Other" marks. border-control, which the AA
  // gate holds to 3:1 on bgPrimary and bgSecondary in every theme (D166).
  // Changed in 0.45.0: was var(--psi-fg-tertiary), which measured 2.84:1 in
  // light and 2.88:1 in acme.
  muted: "var(--psi-border-control)",
  // The plot's :focus-visible outline (D166).
  "focus-ring": "var(--psi-border-focus)",
  // Tick labels.
  axis: "var(--psi-fg-secondary)",
  grid: "var(--psi-border-faint)",
  // The zero line and a crosshair.
  baseline: "var(--psi-border-neutral)",
  // The ring around a dot, a hollow mark.
  surface: "var(--psi-bg-primary)",
  // Meaning, not series: pair each with a sign or an arrow (WCAG 1.4.1).
  // D194: the market's own colours, which data-psi-direction switches.
  up: "var(--psi-data-up)",
  down: "var(--psi-data-down)",
  warning: "var(--psi-fg-warning)",
  // D195: the chart's title, in the heading face whatever titleAs is.
  "title-font": "var(--psi-text-heading-14-20-medium)",
};
