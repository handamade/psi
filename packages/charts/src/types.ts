/** What a column holds; a chart formats every cell from it (D166). */
export type ColumnKind = "label" | "time" | "money" | "count" | "percent";

export interface Column {
  key: string;
  kind: ColumnKind;
  /** ISO 4217 code. Required for "money": Psi does not guess a currency. */
  currency?: string;
  /** For "time": day and week cells are YYYY-MM-DD (a week is its first day),
   * a month is YYYY-MM, a year is YYYY. Inferred from the cell when left out. */
  grain?: "day" | "week" | "month" | "year";
  /** For "money", "count" and "percent": always show + or − (a change). */
  signed?: boolean;
}

export type Cell = string | number | null;
export type Row = Record<string, Cell>;

export interface TypedTable {
  columns: Column[];
  rows: Row[];
  /** Incomplete time buckets: `rows` lists them all, `current` is the one cut off by today. */
  partial?: { rows: number[]; current?: number };
}

export type ChartView = "chart" | "table";

/** The words after an incomplete row's label: "(so far)" and "(part)". */
export interface PartialLabels {
  current: string;
  other: string;
}

export const DEFAULT_PARTIAL_LABELS: PartialLabels = { current: "so far", other: "part" };

/** Props shared by BarChart and LineChart. */
export interface ChartProps {
  /** The rows to draw. Money cells are integer minor units. */
  data: TypedTable;
  /** The chart's title, the table's caption and the plot's accessible name. */
  label: string;
  /** The category column: a `label` or `time` column. */
  x: string;
  /** 1 to 6 value columns, drawn in order as series 1 to 6. A seventh warns in development and is drawn muted. */
  series: string[];
  /** A display name per column key. Otherwise the key in sentence case. */
  labels?: Record<string, string>;
  /** A column drawn after the series in --psi-chart-muted, labelled "Other" unless `labels` names it. Psi never sums it for you. */
  other?: string;
  /** A comparison column, such as the previous period, drawn muted: dashed as a line, outlined as a bar. Only with one series, and not in a stacked chart. */
  compare?: string;
  /** The view shown, when controlled. */
  view?: ChartView;
  /** The view shown first, when uncontrolled. @default "chart" */
  defaultView?: ChartView;
  /** Called when the Chart/Table switch changes. */
  onViewChange?: (view: ChartView) => void;
  /** The title's element, for a dashboard that wants headings. @default "span" */
  titleAs?: "span" | "h2" | "h3" | "h4";
  /** A fixed width in px. Otherwise the chart fills its container. */
  width?: number;
  /** The drawing's height in px, the axis labels included (the title, legend and switch sit outside it). A horizontal BarChart sizes from its rows unless given one. @default 240 */
  height?: number;
  /** For every number and date. Unset: the runtime's default locale. */
  locale?: string;
  /** The switch's chart segment. @default "Chart" */
  chartTabLabel?: string;
  /** The switch's table segment. @default "Table" */
  tableTabLabel?: string;
  /** Shown instead of the chart when there are no rows. @default "No data" */
  emptyLabel?: string;
  /** Ends the plot's accessible name. @default "Use the arrow keys to read values." */
  keysLabel?: string;
  /** False: the plot has no live region, for an app with an announcer of its
   * own (D180). It wins over a `PsiProvider`, which otherwise speaks the
   * readout. @default true, or what the PsiProvider says */
  announce?: boolean;
  /** Called with each readout as the arrow keys move, in the words the live
   * region speaks (D180). Pair it with `announce={false}`, or each line is said
   * twice. */
  onAnnounce?: (message: string) => void;
  /** The words after an incomplete row's label. @default { current: "so far", other: "part" } */
  partialLabels?: PartialLabels;
  /** On the `<figure>`. */
  className?: string;
}
