import { scaleBand, scaleLinear } from "@visx/scale";
import type { ReactElement } from "react";
import { ChartFrame } from "../internal/ChartFrame";
import { categoryTitle, tableKeys, tableLabels } from "../internal/chartData";
import { checkData } from "../internal/checkData";
import { cellAt, column, isMissing, isPartialRow, numberAt } from "../internal/columns";
import { cx } from "../internal/cx";
import { formatCell } from "../internal/format";
import { cutMark, roundedBar } from "../internal/geometry";
import { TipContent, type LegendItem } from "../internal/Legend";
import { Plot } from "../internal/Plot";
import { buildSeries, readoutText, slotName, type SeriesSpec } from "../internal/series";
import { segmentSpan, stackRow } from "../internal/stack";
import { TableView } from "../internal/TableView";
import { axisLabels, rowLabels, timeLabels } from "../internal/timeAxis";
import { askedTimes, timeScale } from "../internal/timeScale";
import { useActivePoint } from "../internal/useActivePoint";
import { useChartLayout } from "../internal/useChartLayout";
import { useChartFormats, useChartWords } from "../internal/useChartSettings";
import { useChartWidth } from "../internal/useChartWidth";
import { useDevWarnings } from "../internal/useDevWarnings";
import { textWidth } from "../internal/textWidth";
import { valueAxis, valueDomain } from "../internal/valueAxis";
import type { ChartProps } from "../types";
import styles from "../internal/chart.module.css";

export interface BarChartProps extends ChartProps {
  /** Side by side, or stacked from zero (positives up, negatives down). @default "grouped" */
  layout?: "grouped" | "stacked";
  /** Bars rise from the baseline, or run from it with the category labels at the start. @default "vertical" */
  orientation?: "vertical" | "horizontal";
  /** Before a stacked category's total in the tooltip and the readout. @default "total" */
  totalLabel?: string;
}

const BAR_MAX = 24;
const GAP = 2;
/** Of a category's room, the part its bars leave free. */
const PADDING = 0.2;
const RADIUS = 4;
/** Half of `.hollow`'s 2px stroke: a hollow bar is inset by it, so the stroke's outer edge lands where a filled bar's edge would. Keep in step with chart.module.css. */
const STROKE_HALF = 1;
/** The least room for the names beside a horizontal chart. Names do not get shorter under compact density, so it is no token (D196). */
const NAMES = 112;
/** What a horizontal chart's own height keeps above and under its rows, at least: compact density does not change a chart's height. */
const EDGES = 32;

/** Bars by category, grouped or stacked (D166). The value axis always includes zero, since a bar's length is its value: for a rate that moves a little, use LineChart. Series 1 to 6 in order, told apart by order and the legend as well as colour; Other and a comparison are muted. One tab stop: arrow keys read each category through PointTooltip's live region. Switches to a ChartTable.
 *
 * Changed in 0.47.0: in compact density (`data-psi-density="compact"`) the title is 12/16, the axes and gaps take less room and the table view has 24px rows. The chart's height is the one you give it.
 *
 * Changed in 0.49.0: Shift with an arrow key moves a twentieth of the chart, five categories at least. It moved one, like the arrow alone. */
export function BarChart(props: BarChartProps) {
  const {
    data, label, x, layout = "grouped", orientation = "vertical", titleAs = "span",
  } = props;
  const formats = useChartFormats(props.locale);
  const words = useChartWords({
    chartTabLabel: props.chartTabLabel, tableTabLabel: props.tableTabLabel, emptyLabel: props.emptyLabel,
    keysLabel: props.keysLabel, partialLabels: props.partialLabels, totalLabel: props.totalLabel,
  }, data.rows.length);
  const horizontal = orientation === "horizontal";
  const stacked = layout === "stacked";
  const [measureRef, width] = useChartWidth(props.width);
  const [layoutRef, space] = useChartLayout();
  const rows = data.rows;
  const active = useActivePoint(rows.length);
  const xCol = column(data, x);
  const { specs, warnings } = buildSeries(data, {
    series: props.series, other: props.other, compare: props.compare, labels: props.labels, otherLabel: words.otherLabel,
    allowCompare: !stacked, compareRule: stacked ? "is not drawn in a stacked chart" : "needs exactly one series",
  });
  // A horizontal chart is a list of rows: a night would be a hole in it (D214).
  const { times, warnings: timeWarnings } = horizontal && props.spacing === "time"
    ? { times: null, warnings: ['Psi charts: spacing="time" is for a vertical BarChart. The rows of a horizontal one are evenly spaced.'] }
    : askedTimes(data, x, xCol, formats, props);
  useDevWarnings([...warnings, ...checkData(data, [x]), ...timeWarnings]);

  const valueCol = specs[0]!.column;
  const nBars = stacked ? 1 : specs.length;
  const beside = horizontal ? rowLabels(data, x, xCol, formats) : [];
  // Dates and times are written by us, so they get the room they take: "Mar 12, 10:00:00 AM" is wider than most names.
  const besideRoom = xCol.kind === "time" ? Math.max(0, ...beside.map((l) => Math.ceil(textWidth(l.text)))) + space.tickGap : 0;
  const edge = {
    top: space.plotPadding, right: horizontal ? space.plotEnd : space.plotPadding,
    bottom: space.axisHeight, left: horizontal ? Math.max(NAMES, besideRoom) : space.axisWidth,
  };
  const rowHeight = stacked ? 32 : Math.max(32, nBars * 12 + 16);
  const height = props.height ?? (horizontal ? rows.length * rowHeight + Math.max(EDGES, edge.top + edge.bottom) : 240);
  const plotH = Math.max(0, height - edge.top - edge.bottom);

  const stacks = stacked
    ? rows.map((r) => stackRow(specs.map((s) => ({ key: s.key, value: isMissing(r, s.key) ? null : numberAt(r, s.key) }))))
    : [];
  const values = stacked
    ? stacks.flatMap((st) => st.flatMap((s) => [s.start, s.end]))
    : rows.flatMap((r) => specs.filter((s) => !isMissing(r, s.key)).map((s) => numberAt(r, s.key)));
  const scaleOver = (range: [number, number]) => scaleLinear<number>({ domain: valueDomain(values, valueCol, formats), range, nice: true });
  // The labels beside a vertical chart decide its width; their text needs no width of its own.
  const m = horizontal ? edge : { ...edge, left: Math.max(edge.left, valueAxis(scaleOver([plotH, 0]), valueCol, formats, false, space.tickGap).room) };
  const plotW = Math.max(0, width - m.left - m.right);
  const keys = rows.map((_, i) => String(i));
  const band = scaleBand<string>({ domain: keys, range: [0, horizontal ? plotH : plotW], padding: PADDING });
  const scale = scaleOver(horizontal ? [0, plotW] : [plotH, 0]);
  const zero = scale(0);
  const axis = valueAxis(scale, valueCol, formats, false, space.tickGap);
  // In a very narrow band the bars share it, with no gap: a gap and a 1px bar each would spill into the next band.
  const time = times && timeScale(times, plotW);
  // On a time axis a band is the usual step wide, with the same padding.
  const bandwidth = time ? time.slot * (1 - PADDING) : band.bandwidth();
  const roomy = (bandwidth - (nBars - 1) * GAP) / nBars;
  const gap = roomy < 1 ? 0 : GAP;
  const thick = roomy < 1 ? bandwidth / nBars : Math.min(BAR_MAX, roomy);
  const groupSize = thick * nBars + gap * (nBars - 1);
  const startOf = (i: number) => (time ? time.at(i) - bandwidth / 2 : (band(String(i)) ?? 0));
  const centerOf = (i: number) => startOf(i) + bandwidth / 2;
  const under = horizontal
    ? []
    : time
      ? timeLabels(times, time, formats, { length: plotW, right: m.right })
      : axisLabels(data, x, xCol, formats, { at: centerOf, length: plotW, right: m.right }).map(({ i, text }) => ({ x: centerOf(i), text }));

  // A vertical stack reads top to bottom: its legend and tooltip list the last series first.
  const visual: SeriesSpec[] = stacked && !horizontal ? [...specs].reverse() : specs;
  const legend: LegendItem[] | undefined = specs.length > 1 ? visual.map((spec) => ({ spec, mark: "bar" })) : undefined;

  const titleAt = (i: number) => categoryTitle(data, x, xCol, i, formats, words.partialLabels);
  const present = (i: number, list: SeriesSpec[]) => list.filter((s) => !isMissing(rows[i]!, s.key));
  const totalAt = (i: number) =>
    stacked ? { label: words.totalLabel, value: formatCell(specs.reduce((sum, s) => sum + numberAt(rows[i]!, s.key), 0), valueCol, formats) } : undefined;

  const a = active.active;
  let tooltip: { x: number; y: number; content: ReactElement } | null = null;
  let readout = "";
  if (a !== null) {
    const top = stacked
      ? Math.max(0, ...stacks[a]!.map((s) => s.end))
      : Math.max(0, ...present(a, specs).map((s) => numberAt(rows[a]!, s.key)));
    const content = (
      <TipContent
        title={titleAt(a)}
        rows={present(a, visual).map((spec) => ({ spec, value: formatCell(cellAt(rows[a]!, spec.key), spec.column, formats) }))}
        total={totalAt(a)}
        mark="bar"
      />
    );
    tooltip = horizontal
      ? { x: m.left + scale(top), y: m.top + centerOf(a), content }
      : { x: m.left + centerOf(a), y: m.top + scale(top), content };
    readout = readoutText(titleAt(a), present(a, specs).map((s) => ({ label: s.label, value: formatCell(cellAt(rows[a]!, s.key), s.column, formats) })), totalAt(a));
  }

  /** One bar. A hollow one is inset by half its stroke on every side, and filled when that leaves it no inside. `from` and `to` are the pixel bounds along the value axis (from < to), `across` where the bar starts on the category axis. */
  const bar = (key: string, spec: SeriesSpec, i: number, from: number, to: number, across: number, positive: boolean, radius: number, outermost?: boolean) => {
    const hollow = (spec.kind === "compare" || isPartialRow(data, i)) && Math.min(thick, to - from) > 2 * STROKE_HALF;
    const slot = styles[slotName(spec.slot)];
    const inset = hollow ? STROKE_HALF : 0;
    const f = from + inset;
    const t = to - inset;
    const w = thick - 2 * inset;
    const d = horizontal
      ? roundedBar(f, across + inset, t - f, w, positive ? "right" : "left", radius)
      : roundedBar(across + inset, f, w, t - f, positive ? "top" : "bottom", radius);
    if (!d) return null;
    return (
      <path
        key={key}
        d={d}
        className={hollow ? cx(styles.hollow, styles.stroke, slot) : cx(styles.fill, slot)}
        data-series={spec.key}
        data-outermost={outermost === undefined ? undefined : String(outermost)}
      />
    );
  };

  const table = (
    <TableView data={data} label={label} formats={formats} partialLabels={words.partialLabels} keys={tableKeys(props)} labels={tableLabels(specs, props.labels)} />
  );

  return (
    <ChartFrame
      label={label} titleAs={titleAs} view={props.view} defaultView={props.defaultView} onViewChange={props.onViewChange}
      legend={legend} empty={rows.length === 0} words={words}
      table={table} className={props.className} ref={props.ref}
    >
      <Plot label={label} keysLabel={words.keysLabel} active={active} readout={readout} tooltip={tooltip} measureRef={measureRef} layoutRef={layoutRef} announce={props.announce} onAnnounce={props.onAnnounce}>
        {width > 0 ? (
          <svg className={styles.svg} width={width} height={height} aria-hidden="true">
            <g transform={`translate(${m.left},${m.top})`}>
              {axis.ticks.map((t) => {
                const p = scale(t);
                return horizontal ? (
                  <g key={t}>
                    <line className={styles.grid} x1={p} x2={p} y1={0} y2={plotH} />
                    <text className={styles.tick} x={p} y={plotH + space.tickOffset} textAnchor="middle">{axis.label(t)}</text>
                  </g>
                ) : (
                  <g key={t}>
                    <line className={styles.grid} x1={0} x2={plotW} y1={p} y2={p} />
                    <text className={styles.tick} x={-space.tickGap} y={p} dy="0.32em" textAnchor="end">{axis.label(t)}</text>
                  </g>
                );
              })}
              {a !== null ? (
                horizontal ? (
                  <line className={styles.crosshair} x1={0} x2={plotW} y1={centerOf(a)} y2={centerOf(a)} />
                ) : (
                  <line className={styles.crosshair} x1={centerOf(a)} x2={centerOf(a)} y1={0} y2={plotH} />
                )
              ) : null}
              {rows.map((row, i) => {
                const k = String(i);
                const bandStart = startOf(i);
                const across = bandStart + (bandwidth - groupSize) / 2;
                const step = band.step();
                // Half the gap to each neighbour, and at the ends all of it: the pointer finds the first and last bar from the plot's edge (D187).
                const [hitStart, hitEnd] = time
                  ? time.hit(i)
                  : [
                      i === 0 ? 0 : bandStart - (step - bandwidth) / 2,
                      i === rows.length - 1 ? (horizontal ? plotH : plotW) : bandStart + (step + bandwidth) / 2,
                    ];
                // A row whose time cannot be read has no place on a time axis.
                const placed = !time || time.placed(i);
                return (
                  <g key={k}>
                    {!placed ? null : stacked
                      ? stacks[i]!.map((seg) => {
                          const spec = specs.find((s) => s.key === seg.key)!;
                          const span = segmentSpan(scale(seg.start), scale(seg.end), seg.outermost, GAP);
                          if (!span) return null;
                          return bar(seg.key, spec, i, span[0], span[1], across, seg.value > 0, seg.outermost ? RADIUS : 0, seg.outermost);
                        })
                      : specs.map((spec, s) => {
                          if (isMissing(row, spec.key)) return null;
                          const v = numberAt(row, spec.key);
                          const end = scale(v);
                          return bar(spec.key, spec, i, Math.min(zero, end), Math.max(zero, end), across + s * (thick + gap), v >= 0, RADIUS);
                        })}
                    <rect
                      className={styles.hit}
                      x={horizontal ? 0 : hitStart} y={horizontal ? hitStart : 0}
                      width={horizontal ? plotW : hitEnd - hitStart} height={horizontal ? hitEnd - hitStart : plotH}
                      onPointerEnter={() => active.point(i)}
                    />
                  </g>
                );
              })}
              {beside.map(({ i, text }) => (
                <text key={i} className={styles.tick} x={-space.tickGap} y={centerOf(i)} dy="0.32em" textAnchor="end">{text}</text>
              ))}
              {time?.marks.map((x, k) => <path key={k} className={styles.cut} data-psi-chart-cut="" d={cutMark(x, plotH)} />)}
              {under.map(({ x, text }, k) => (
                <text key={k} className={styles.tick} x={x} y={plotH + space.tickOffset} textAnchor="middle">{text}</text>
              ))}
              {horizontal ? (
                <line className={styles.baseline} x1={zero} x2={zero} y1={0} y2={plotH} />
              ) : (
                <line className={styles.baseline} x1={0} x2={plotW} y1={zero} y2={zero} />
              )}
            </g>
          </svg>
        ) : null}
      </Plot>
    </ChartFrame>
  );
}
