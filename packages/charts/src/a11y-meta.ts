/**
 * Single-source keyboard/assistive-tech metadata, rendered into generated
 * docs (see scripts/emit-docs.ts). The type is copied from
 * packages/react/src/a11y-meta.ts; every claim is checked against the
 * component's implementation.
 */
export interface A11yEntry {
  keyboard: Array<{ keys: string; behavior: string }>;
  notes?: string;
  /** Machine-readable form of "Requires an accessible name": at least one of
   * these attributes must be present. Read by the MCP's check tool (D129). */
  accessibleName?: { oneOf: string[] };
}

const plotKeys: A11yEntry["keyboard"] = [
  { keys: "Tab", behavior: "Focuses the plot, one tab stop." },
  { keys: "← / →, ↑ / ↓", behavior: "Move to the previous or next category, and speak it." },
  { keys: "Shift + an arrow key", behavior: "Moves a twentieth of the chart, five categories at least, and speaks the one it lands on. Page Up and Page Down still scroll the page." },
  { keys: "Home / End", behavior: "Move to the first or last category." },
  { keys: "Escape", behavior: "Clears the active category. With none active it passes on, so a Dialog around the chart closes." },
];

const plotNotes =
  "The plot is one tab stop, a group named \"{label}. {keysLabel}\". A keyboard move speaks the category and every value through PointTooltip's polite live region; a pointer move shows the tooltip without speaking. announce={false} leaves the live region out and onAnnounce takes each line, for an app with an announcer of its own; under a PsiProvider the provider speaks it (D180). The Chart/Table switch is a SegmentedControl in a TabsBar, named \"{label}: view\", and the table view is a ChartTable with a caption and row headers. Series are told apart by order, the legend, marker shapes and direct labels as well as colour. New data under a chosen category changes the tooltip and is not spoken; the next key press reads it. While the chart is shown the hidden table is left as it was, and it is brought up to date when it is shown. Forced colours keep the zero line, the crosshair and the grid. A chart of more than 100 rows says in its name that Shift takes larger steps, unless keysLabel is set. With spacing=\"time\" the gaps are heard as a jump in the time of the next category; the marks of closed hours are not spoken. Translatable: chartTabLabel, tableTabLabel, emptyLabel, keysLabel and partialLabels, or once for every chart in PsiProvider words.charts, which also has otherLabel and viewLabel.";

export const a11yMeta: Record<string, A11yEntry> = {
  BarChart: { keyboard: plotKeys, notes: plotNotes, accessibleName: { oneOf: ["label"] } },
  LineChart: { keyboard: plotKeys, notes: plotNotes, accessibleName: { oneOf: ["label"] } },
  CandlestickChart: {
    keyboard: plotKeys,
    notes: "The plot is one tab stop, a group named \"{label}. {keysLabel}\". An arrow key speaks a candle: its time, whether the price went up, down or was unchanged, then open, high, low and close. A step that is still running says so, and a new price under a chosen candle changes the tooltip and is not spoken. A pointer shows the tooltip without speaking. A rise is hollow, a fall is filled and an unchanged price is a dash, so nothing rests on colour, also in forced colours; the legend shows the first two where the chart is 400px wide or more, and the tooltip names each. The table view is a ChartTable of the same rows. announce, onAnnounce and the Chart/Table switch work as in LineChart. Translatable: candleLabels, chartTabLabel, tableTabLabel, emptyLabel, keysLabel and partialLabels, or once for every chart in PsiProvider words.charts.",
    accessibleName: { oneOf: ["label"] },
  },
  Sparkline: {
    keyboard: [],
    notes: "Not focusable. role=\"img\", named from its label and its first and last values; no table view. Its sentence is translatable in PsiProvider words.charts: trendLabel, noTrendLabel, noValueLabel.",
    accessibleName: { oneOf: ["label"] },
  },
  Stat: {
    keyboard: [],
    notes: "Not focusable. role=\"group\", named by its label. The arrow is aria-hidden; the sign carries the direction, so the change never rests on colour (WCAG 1.4.1).",
  },
  ChartTable: {
    keyboard: [],
    notes: "A native table. The caption names it, the first column is a row header, and an incomplete row says so in its row header.",
    accessibleName: { oneOf: ["label"] },
  },
};
