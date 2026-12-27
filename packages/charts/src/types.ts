import type { ValueFormat, ValueKind } from "@handamade/psi-react";
import type { Ref } from "react";

/** What a column holds; a chart formats every cell from it (D166). */
export type ColumnKind = ValueKind;

/** A column: its key, and how its cells are written (D187). The rest of it is
 * `psi-react`'s `ValueFormat`, so `useFormat` writes a table of your own the
 * same way. A `time` cell is YYYY, YYYY-MM, YYYY-MM-DD (a week is its first
 * day), an ISO date and time, or milliseconds since 1970.
 *
 * Changed in 0.47.0: `kind` can be `rate`, and `grain` can be `hour`, `minute` or
 * `second`: give a `switch` or a `Record` over all of them the new ones. A percent
 * is written the locale's own way ("12,5 %" in German), and a negative number has
 * a true minus (U+2212): compare numbers, not their text. */
export interface Column extends ValueFormat {
  /** The cells' key in each row. */
  key: string;
}

/** Time without rows that a chart leaves out, such as a night on an exchange or a public holiday (D214). Each end is written like a cell of the time column: an ISO date, a date and time, or milliseconds since 1970. Without an offset it is read on that column's clock. `to` is when it opens again, so a day off is `{ from: "2026-12-25", to: "2026-12-26" }`. */
export interface TimeSpan {
  from: string | number;
  to: string | number;
}

/** Hours that are closed every week, on the time column's clock (D224): `{ from: "17:00", to: "08:00" }` is every night, `{ days: [6, 0] }` every weekend, and `[{ days: [5], from: "17:00" }, { days: [6] }, { days: [0], to: "17:00" }]` from Friday 17:00 to Sunday 17:00. They follow the clock when it changes. Spans that touch are one. */
export interface WeeklyHours {
  /** The days it starts on, 0 for Sunday to 6 for Saturday. Unset: every day. */
  days?: readonly number[];
  /** When it closes, as "17:00". Unset: where the day begins. */
  from?: string;
  /** When it opens again, as "08:00": on the next day when it is not after `from`. Unset: where the day ends. */
  to?: string;
}

/** null is a missing value: a gap in a line, and "—" in the table. One that is
 * not finite, or that its column cannot read, is a gap too, and prints "–". */
export type Cell = string | number | null;
export type Row = Record<string, Cell>;

/** The data every chart draws (D166): typed columns, and rows by column key. */
export interface TypedTable {
  /** What each key holds. */
  columns: Column[];
  /** One object per category, in the order drawn, evenly spaced unless the chart has `spacing="time"`: each column's key with a `string`, a `number`, or `null` for a missing value. */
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

/** A candle's words (D224): the four prices, and which way the price went. */
export interface CandleLabels {
  open: string;
  high: string;
  low: string;
  close: string;
  up: string;
  down: string;
  same: string;
}

/** Props shared by BarChart, LineChart and, but for the series, CandlestickChart. */
export interface ChartProps {
  /** The rows to draw. Money cells are integer minor units. */
  data: TypedTable;
  /** The chart's title, the table's caption and the plot's accessible name. */
  label: string;
  /** The category column: a `label` or `time` column. */
  x: string;
  /** 1 to 6 value columns, drawn in order as series 1 to 6. A seventh warns in development and is drawn muted. */
  series: string[];
  /** A display name per column key: a series', and the `x` column's, which heads the table's first column. Otherwise the key in sentence case. Changed in 0.51.0: a name for `x` was ignored. */
  labels?: Record<string, string>;
  /** A column drawn after the series in --psi-chart-muted, labelled "Other" unless `labels` names it. Psi never sums it for you. */
  other?: string;
  /** How the rows stand along the axis (D214). `"even"`: side by side, so a night without rows takes no room. `"time"`: each at its own time, so time without rows keeps its real width and a line breaks there. For a column of days, or of times within a day (`hour`, `minute`, `second`), with the rows in order of time and at a steady pace: put single trades into buckets first. Not for a horizontal `BarChart`. Changed in 0.50.0: days stand at their own date. They were evenly spaced, with a warning. @default "even" */
  spacing?: "even" | "time";
  /** With `spacing="time"`: time to leave out, such as nights and weekends (D214). Each entry is one span of time, or hours of every week (`WeeklyHours`), which holds for as long as the chart runs. A span with a row inside it is not cut, and time without rows that is not listed keeps its real width.
   *
   * Between hours, each cut is drawn a little wider than one step, with two strokes on the axis; where strokes would be closer than 8px, some are left out. One that is no wider than its cut would be keeps its width and has no strokes, and the line still breaks there. Between days, a closed day takes no room at all: Friday stands beside Monday and the line runs on. Only whole days count there.
   *
   * Changed in 0.50.0: the list also takes `WeeklyHours`, whose `from` and `to` are optional. Code that reads them out of this prop's type checks for `undefined`. */
  closed?: (TimeSpan | WeeklyHours)[];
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
  /** For every number and date. Unset: `PsiProvider formats.locale`, then the runtime's default locale. Set one of them when you render on a server. */
  locale?: string;
  /** The switch's chart segment. @default "Chart" */
  chartTabLabel?: string;
  /** The switch's table segment. @default "Table" */
  tableTabLabel?: string;
  /** Shown instead of the chart when there are no rows. @default "No data" */
  emptyLabel?: string;
  /** Ends the plot's accessible name. A chart of more than 100 rows adds ", with Shift for larger steps". @default "Use the arrow keys to read values." */
  keysLabel?: string;
  /** False: the plot has no live region, for an app with an announcer of its
   * own (D180). It wins over a `PsiProvider`, which otherwise speaks the
   * readout. @default true, or what the PsiProvider says */
  announce?: boolean;
  /** Called with each readout as the arrow keys move, in the words the live
   * region speaks (D180). Pair it with `announce={false}`, or each line is said
   * twice. */
  onAnnounce?: (message: string) => void;
  /** The words after an incomplete row's label. `PsiProvider words.charts` sets these words, and the two views', the empty state's and the keys', for every chart. @default { current: "so far", other: "part" } */
  partialLabels?: PartialLabels;
  /** On the `<figure>`. */
  className?: string;
  /** Forwarded ref to the `<figure>` (D208). */
  ref?: Ref<HTMLElement>;
}
