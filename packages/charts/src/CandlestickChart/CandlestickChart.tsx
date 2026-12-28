import { scaleLinear, scalePoint } from "@visx/scale";
import type { ReactElement } from "react";
import { candleForm, candlePath, candleRoom, crisp, moveOf, type Move, type Prices } from "../internal/candle";
import { ChartFrame } from "../internal/ChartFrame";
import { categoryTitle } from "../internal/chartData";
import { checkData } from "../internal/checkData";
import { cellAt, column, givenLabel, isMissing, numberAt } from "../internal/columns";
import { cx } from "../internal/cx";
import { formatCell } from "../internal/format";
import { cutMark } from "../internal/geometry";
import { LegendList } from "../internal/Legend";
import { Plot } from "../internal/Plot";
import { buildSeries } from "../internal/series";
import { TableView } from "../internal/TableView";
import { axisLabels, timeLabels } from "../internal/timeAxis";
import { askedTimes, timeScale } from "../internal/timeScale";
import { useActivePoint } from "../internal/useActivePoint";
import { useChartLayout } from "../internal/useChartLayout";
import { useChartFormats, useChartWords } from "../internal/useChartSettings";
import { useChartWidth } from "../internal/useChartWidth";
import { useDevWarnings, type DevWarning } from "../internal/useDevWarnings";
import { fittedColumn, valueAxis, valueDomain } from "../internal/valueAxis";
import type { CandleLabels, ChartProps, TypedTable } from "../types";
import styles from "../internal/chart.module.css";

export interface CandlestickChartProps extends Omit<ChartProps, "series" | "labels" | "other" | "compare"> {
  /** The column with the first price of each step. @default "open" */
  open?: string;
  /** The column with its highest price. @default "high" */
  high?: string;
  /** The column with its lowest price. @default "low" */
  low?: string;
  /** The column with its last price, or the newest while the step is running. @default "close" */
  close?: string;
  /** The words for the four prices and the three ways a price can go, in the legend, the tooltip, the spoken line and the table. `PsiProvider words.charts` sets them for every chart. @default { open: "Open", high: "High", low: "Low", close: "Close", up: "Up", down: "Down", same: "Unchanged" } */
  candleLabels?: CandleLabels;
  /** A display name per column key (D239), as on the other charts: `{ at: "Time" }` heads the table's first column, which is otherwise the key in sentence case. For a price's column it takes the place of `candleLabels`, in the tooltip and the spoken line too. */
  labels?: Record<string, string>;
}

const PARTS = ["open", "high", "low", "close"] as const;
/** From this width the title's line has room for the legend. In a narrower chart the tooltip shows the same key beside its word. */
const LEGEND_ROOM = 400;
/** Between the crosshair and the candle it points at. */
const CLEAR = 3;

/** A candle in the size of a legend's key. */
function CandleKey({ move }: { move: Move }) {
  return (
    <svg className={styles.key} width={9} height={14} viewBox="0 0 9 14" aria-hidden="true">
      <path className={cx(styles.candle, styles[move])} d={candlePath(4.5, { high: 1, open: move === "same" ? 7 : 4, close: move === "same" ? 7 : 10, low: 13 }, move, "candle", 9)} />
    </svg>
  );
}

/** What is wrong with the prices and is drawn all the same, by its first row. */
function checkPrices(data: TypedTable, keys: Record<(typeof PARTS)[number], string>): DevWarning[] {
  if (process.env.NODE_ENV === "production") return [];
  const row = data.rows.findIndex((r) => {
    if (PARTS.some((part) => isMissing(r, keys[part]))) return false;
    const [open, high, low, close] = PARTS.map((part) => numberAt(r, keys[part])) as [number, number, number, number];
    return high < Math.max(open, close) || low > Math.min(open, close);
  });
  return row < 0 ? [] : [{ once: "prices", text: `Psi charts: row ${row} opens or closes outside its own low and high. Its candle covers all four prices.` }];
}

/** A price by steps of time (D224): each candle's body runs from the open to the close and its wick from the low to the high. A body that rose is hollow and one that fell is filled, in the market's colours for up and down, which `data-psi-direction` sets; an unchanged price is a dash across the wick. The value axis fits the prices and never starts at zero for its own sake. A row without all four prices draws nothing. With less than 4px for each row, a candle is a line, thicker where the price fell, and under 2px a line in one colour from low to high: longer steps, a week instead of a day, show more. One tab stop: arrow keys read each candle through PointTooltip's live region. Switches to a ChartTable. */
export function CandlestickChart(props: CandlestickChartProps) {
  const { data, label, x, titleAs = "span" } = props;
  const keys = { open: props.open ?? "open", high: props.high ?? "high", low: props.low ?? "low", close: props.close ?? "close" };
  const formats = useChartFormats(props.locale);
  const words = useChartWords({
    chartTabLabel: props.chartTabLabel, tableTabLabel: props.tableTabLabel, emptyLabel: props.emptyLabel,
    keysLabel: props.keysLabel, partialLabels: props.partialLabels, candleLabels: props.candleLabels,
  }, data.rows.length);
  const say = words.candleLabels;
  const labels = props.labels ?? {};
  const nameOf = (part: (typeof PARTS)[number]) => givenLabel(labels, keys[part]) ?? say[part];
  const height = props.height ?? 240;
  const [measureRef, width] = useChartWidth(props.width);
  const [layoutRef, space] = useChartLayout();
  const top = space.plotPadding;
  const rows = data.rows;
  const active = useActivePoint(rows.length);
  const xCol = column(data, x);
  const { specs, warnings } = buildSeries(data, { series: PARTS.map((part) => keys[part]), allowCompare: false, compareRule: "" });
  const { times, warnings: timeWarnings } = askedTimes(data, x, xCol, formats, props);

  /** A row's four prices, or null when one is missing. */
  const prices: (Prices | null)[] = rows.map((row) =>
    PARTS.some((part) => isMissing(row, keys[part]))
      ? null
      : { open: numberAt(row, keys.open), high: numberAt(row, keys.high), low: numberAt(row, keys.low), close: numberAt(row, keys.close) });
  const plotH = Math.max(0, height - top - space.axisHeight);
  const values = prices.flatMap((p) => (p ? [p.open, p.high, p.low, p.close] : []));
  const valueCol = fittedColumn(values, specs[0]!.column, formats);
  const py = scaleLinear<number>({ domain: valueDomain(values, valueCol, formats, true), range: [plotH, 0], nice: true });
  const axis = valueAxis(py, valueCol, formats, true, space.tickGap);
  const left = Math.max(space.axisWidth, axis.room);
  const right = space.plotPadding - candleRoom(rows.length, width - left - space.plotPadding, space.plotPadding);
  const plotW = Math.max(0, width - left - right);

  const px = scalePoint<string>({ domain: rows.map((_, i) => String(i)), range: [0, plotW], padding: 0.5 });
  const time = times && timeScale(times, plotW);
  const at = time ? time.at : (i: number) => px(String(i)) ?? 0;
  const slot = time ? time.slot : px.step();
  const form = candleForm(slot);
  useDevWarnings([
    ...warnings, ...checkData(data, [x]), ...timeWarnings, ...checkPrices(data, keys),
    ...(plotW > 0 && rows.length > 1 && form === "range"
      ? [{ once: "room", text: `Psi charts: ${rows.length} candles have less than 2px each, so only the range of each is drawn. Give the chart longer steps, such as weeks for days, or fewer rows.` }]
      : []),
  ]);
  const categories = time
    ? timeLabels(times, time, formats, { length: plotW, right })
    : axisLabels(data, x, xCol, formats, { at, length: plotW, right }).map(({ i, text }) => ({ x: at(i), text }));

  const candles = prices.map((p, i) => {
    if (!p || (time && !time.placed(i))) return null;
    const move = moveOf(p);
    const d = candlePath(at(i), { open: py(p.open), high: py(p.high), low: py(p.low), close: py(p.close) }, move, form, slot);
    return <path key={i} className={cx(styles.candle, form === "range" ? styles.same : styles[move])} data-move={move} d={d} />;
  });

  const a = active.active;
  let tooltip: { x: number; y: number; content: ReactElement } | null = null;
  let readout = "";
  let crosshair: ReactElement | null = null;
  if (a !== null) {
    const p = prices[a]!;
    const move = p && moveOf(p);
    const title = categoryTitle(data, x, xCol, a, formats, words.partialLabels);
    const lines = PARTS.filter((part) => !isMissing(rows[a]!, keys[part])).map((part) => ({ part, label: nameOf(part), value: formatCell(cellAt(rows[a]!, keys[part]), specs[PARTS.indexOf(part)]!.column, formats) }));
    const [high, low] = p ? [py(Math.max(p.open, p.high, p.low, p.close)), py(Math.min(p.open, p.high, p.low, p.close))] : [plotH, plotH];
    tooltip = {
      x: left + at(a),
      y: top + (p ? high : plotH),
      content: (
        <div className={styles.tip}>
          <span>{title}</span>
          {move ? <span className={styles.tipRow}><CandleKey move={move} />{say[move]}</span> : null}
          <span className={styles.tipPrices}>
            {lines.map((line) => (
              <span key={line.part} className={styles.tipRow}><span>{line.label}</span><strong>{line.value}</strong></span>
            ))}
          </span>
        </div>
      ),
    };
    readout = `${title}: ${[...(move ? [say[move]] : []), ...lines.map((line) => `${line.label} ${line.value}`)].join(", ")}`;
    // It stops short of the candle: through a hollow body it would read as a wick.
    const c = crisp(at(a));
    crosshair = p ? (
      <>
        {high - CLEAR > 0 ? <line className={styles.crosshair} x1={c} x2={c} y1={0} y2={high - CLEAR} /> : null}
        {low + CLEAR < plotH ? <line className={styles.crosshair} x1={c} x2={c} y1={low + CLEAR} y2={plotH} /> : null}
      </>
    ) : <line className={styles.crosshair} x1={c} x2={c} y1={0} y2={plotH} />;
  }

  const legend = width >= LEGEND_ROOM && form !== "range"
    ? <LegendList items={(["up", "down"] as const).map((move) => ({ id: move, mark: <CandleKey move={move} />, label: say[move] }))} />
    : undefined;
  const table = (
    <TableView data={data} label={label} formats={formats} partialLabels={words.partialLabels}
      keys={[x, ...PARTS.map((part) => keys[part])]} labels={{ ...labels, ...Object.fromEntries(PARTS.map((part) => [keys[part], nameOf(part)])) }} />
  );

  return (
    <ChartFrame label={label} titleAs={titleAs} view={props.view} defaultView={props.defaultView} onViewChange={props.onViewChange}
      legendList={legend} empty={rows.length === 0} words={words}
      table={table} className={props.className} ref={props.ref}>
      <Plot label={label} keysLabel={words.keysLabel} active={active} readout={readout} tooltip={tooltip} measureRef={measureRef} layoutRef={layoutRef} announce={props.announce} onAnnounce={props.onAnnounce}>
        {width > 0 && rows.length > 0 ? (
          <svg className={styles.svg} width={width} height={height} aria-hidden="true">
            <g transform={`translate(${left},${top})`}>
              {axis.ticks.map((t) => (
                <g key={t}>
                  <line className={styles.grid} x1={0} x2={plotW} y1={py(t)} y2={py(t)} />
                  <text className={styles.tick} x={-space.tickGap} y={py(t)} dy="0.32em" textAnchor="end">{axis.label(t)}</text>
                </g>
              ))}
              {time?.marks.map((x, k) => <path key={k} className={styles.cut} data-psi-chart-cut="" d={cutMark(x, plotH)} />)}
              {categories.map(({ x, text }, k) => (
                <text key={k} className={styles.tick} x={x} y={plotH + space.tickOffset} textAnchor="middle">{text}</text>
              ))}
              {crosshair}
              {candles}
              {rows.map((_, i) => {
                const [from, to] = time ? time.hit(i) : [i === 0 ? 0 : at(i) - slot / 2, i === rows.length - 1 ? plotW : at(i) + slot / 2];
                return <rect key={i} className={styles.hit} x={from} y={0} width={to - from} height={plotH} onPointerEnter={() => active.point(i)} />;
              })}
            </g>
          </svg>
        ) : null}
      </Plot>
    </ChartFrame>
  );
}
