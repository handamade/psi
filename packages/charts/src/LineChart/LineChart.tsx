import { scaleLinear, scalePoint } from "@visx/scale";
import { LinePath } from "@visx/shape";
import type { ReactElement } from "react";
import { ChartFrame } from "../internal/ChartFrame";
import { categoryTitle, tableKeys, tableLabels } from "../internal/chartData";
import { checkData } from "../internal/checkData";
import { cellAt, column, isMissing, isPartialRow, numberAt } from "../internal/columns";
import { cx } from "../internal/cx";
import { formatCell } from "../internal/format";
import { cutMark } from "../internal/geometry";
import { spreadLabels } from "../internal/labels";
import { TipContent, type LegendItem } from "../internal/Legend";
import { markerPath } from "../internal/markers";
import { Plot } from "../internal/Plot";
import { buildSeries, readoutText, slotName, type SeriesSpec } from "../internal/series";
import { TableView } from "../internal/TableView";
import { textWidth } from "../internal/textWidth";
import { axisLabels, timeLabels } from "../internal/timeAxis";
import { askedTimes, timeScale } from "../internal/timeScale";
import { useActivePoint } from "../internal/useActivePoint";
import { useChartLayout } from "../internal/useChartLayout";
import { useChartFormats, useChartWords } from "../internal/useChartSettings";
import { useChartWidth } from "../internal/useChartWidth";
import { useDevWarnings } from "../internal/useDevWarnings";
import { fittedColumn, valueAxis, valueDomain } from "../internal/valueAxis";
import type { ChartProps } from "../types";
import styles from "../internal/chart.module.css";

export interface LineChartProps extends ChartProps {
  /** Where the value axis starts (D187). `"zero"` keeps heights in proportion. `"data"` runs from the lowest to the highest value, so a small move shows: for a price or an exchange rate, where zero says nothing. Unset, it is `"data"` when the first series is a `rate`, and `"zero"` for every other kind. */
  valueRange?: "zero" | "data";
}

const LABEL_GAP = 16;
const CHAR_W = 7;
/** The most room the right margin gives a direct label; a longer label falls back to the legend. */
const LABEL_MAX = 160;
const LABEL_PAD = 12;
const MIN_PLOT = 160;

/** Lines by category (D166): series 1 to 6, each with its own marker shape and a direct label at its end when there is room (otherwise a legend); Other muted; a comparison dashed. One tab stop: arrow keys read each category through PointTooltip's live region. Switches to a ChartTable.
 *
 * Changed in 0.47.0: in compact density (`data-psi-density="compact"`) the title is 12/16, the axes and gaps take less room and the table view has 24px rows. The chart's height is the one you give it.
 *
 * Changed in 0.49.0: Shift with an arrow key moves a twentieth of the chart, five categories at least. It moved one, like the arrow alone. */
export function LineChart(props: LineChartProps) {
  const {
    data, label, x, titleAs = "span",
  } = props;
  const formats = useChartFormats(props.locale);
  const words = useChartWords({
    chartTabLabel: props.chartTabLabel, tableTabLabel: props.tableTabLabel, emptyLabel: props.emptyLabel,
    keysLabel: props.keysLabel, partialLabels: props.partialLabels,
  }, data.rows.length);
  const height = props.height ?? 240;
  const [measureRef, width] = useChartWidth(props.width);
  const [layoutRef, space] = useChartLayout();
  const top = space.plotPadding;
  const rows = data.rows;
  const active = useActivePoint(rows.length);
  const xCol = column(data, x);
  const { specs, warnings } = buildSeries(data, {
    series: props.series, other: props.other, compare: props.compare, labels: props.labels, otherLabel: words.otherLabel,
    allowCompare: true, compareRule: "needs exactly one series",
  });
  const { times, warnings: timeWarnings } = askedTimes(data, x, xCol, formats, props);
  useDevWarnings([...warnings, ...checkData(data, [x]), ...timeWarnings]);
  const valueCol = specs[0]!.column;

  const fitted = (props.valueRange ?? (valueCol.kind === "rate" ? "data" : "zero")) === "data";
  const plotH = Math.max(0, height - top - space.axisHeight);
  const values = rows.flatMap((r) => specs.filter((s) => !isMissing(r, s.key)).map((s) => numberAt(r, s.key)));
  const axisCol = fitted ? fittedColumn(values, valueCol, formats) : valueCol;
  const py = scaleLinear<number>({ domain: valueDomain(values, axisCol, formats, fitted), range: [plotH, 0], nice: true });
  const axis = valueAxis(py, axisCol, formats, fitted, space.tickGap);
  const left = Math.max(space.axisWidth, axis.room);

  /** Whether a row has a mark in a series: a value, and on a time axis a time (D214). */
  const drawn = (i: number, key: string) => i >= 0 && i < rows.length && !isMissing(rows[i]!, key) && (!times || times.instants[i] !== null);
  const lastIndex = (s: SeriesSpec) => {
    for (let i = rows.length - 1; i >= 0; i--) if (drawn(i, s.key)) return i;
    return -1;
  };
  const ends = specs.map((spec) => ({ spec, i: lastIndex(spec) })).filter((e) => e.i >= 0);
  const wantedLabelW = Math.max(0, ...ends.map((e) => Math.max(e.spec.label.length * CHAR_W, textWidth(e.spec.label)))) + LABEL_PAD;
  const labelW = Math.min(LABEL_MAX, wantedLabelW);
  const spread = ends.length > 1 ? spreadLabels(ends.map((e) => py(numberAt(rows[e.i]!, e.spec.key))), LABEL_GAP, 0, plotH) : null;
  // At the edge a label stands beside its line's end only when the lines end there together.
  const together = ends.every((e) => e.i === ends[0]!.i);
  const direct = spread !== null && together && wantedLabelW <= LABEL_MAX && width - left - space.plotEnd - labelW >= MIN_PLOT;
  const right = space.plotEnd + (direct ? labelW : 0);
  const plotW = Math.max(0, width - left - right);
  const legend: LegendItem[] | undefined = specs.length > 1 && !direct ? specs.map((spec) => ({ spec, mark: "line" })) : undefined;

  const keys = rows.map((_, i) => String(i));
  const px = scalePoint<string>({ domain: keys, range: [0, plotW], padding: 0.5 });
  const time = times && timeScale(times, plotW);
  const at = time ? time.at : (i: number) => px(String(i)) ?? 0;
  const step = time ? time.slot : px.step();
  /** Whether a line may run from row i - 1 to row i. */
  const joined = (i: number) => !time || time.joined(i);
  const categories = time
    ? timeLabels(times, time, formats, { length: plotW, right: space.plotEnd })
    : axisLabels(data, x, xCol, formats, { at, length: plotW, right: space.plotEnd }).map(({ i, text }) => ({ x: at(i), text }));
  // The rows a line runs through, with a break in it before each row that starts a new stretch.
  const stops = rows.flatMap((_, i) => (i === 0 || joined(i) ? [i] : [null, i]));

  const titleAt = (i: number) => categoryTitle(data, x, xCol, i, formats, words.partialLabels);
  const present = (i: number) => specs.filter((s) => !isMissing(rows[i]!, s.key));
  const a = active.active;
  let tooltip: { x: number; y: number; content: ReactElement } | null = null;
  let readout = "";
  if (a !== null) {
    const here = present(a);
    const peak = here.length ? Math.max(...here.map((s) => numberAt(rows[a]!, s.key))) : 0;
    // With no value here it points at zero, or at the nearest edge when zero is out of range.
    const y = Math.min(plotH, Math.max(0, py(peak)));
    tooltip = {
      x: left + at(a),
      y: top + y,
      content: <TipContent title={titleAt(a)} rows={here.map((spec) => ({ spec, value: formatCell(cellAt(rows[a]!, spec.key), spec.column, formats) }))} mark="line" />,
    };
    readout = readoutText(titleAt(a), here.map((s) => ({ label: s.label, value: formatCell(cellAt(rows[a]!, s.key), s.column, formats) })));
  }

  const strokeClass = (spec: SeriesSpec, broken?: "dashed" | "dotted" | false) => cx(styles.line, styles.stroke, styles[slotName(spec.slot)], broken && styles[broken]);
  const marker = (spec: SeriesSpec, i: number, hollow: boolean) => (
    <path key={`${spec.key}-${i}`} data-shape={spec.shape} d={markerPath(spec.shape, at(i), py(numberAt(rows[i]!, spec.key)), 4)}
      className={hollow || spec.hollow ? cx(styles.hollow, styles.stroke, styles[slotName(spec.slot)]) : cx(styles.marker, styles.fill, styles[slotName(spec.slot)])} />
  );

  /** Dashed connectors into and out of each partial point, so an incomplete bucket never reads as a full one. A comparison is dashed all along, so there they are dotted. */
  const partialSegments = (spec: SeriesSpec) => {
    const seen = new Set<string>();
    const out: ReactElement[] = [];
    for (const i of data.partial?.rows ?? []) {
      if (!drawn(i, spec.key)) continue;
      for (const j of [i - 1, i + 1]) {
        if (!drawn(j, spec.key) || !joined(Math.max(i, j))) continue;
        const id = `${Math.min(i, j)}-${Math.max(i, j)}`;
        if (seen.has(id)) continue;
        seen.add(id);
        const [from, to] = j < i ? [j, i] : [i, j];
        out.push(<line key={id} className={strokeClass(spec, spec.kind === "compare" ? "dotted" : "dashed")} x1={at(from)} y1={py(numberAt(rows[from]!, spec.key))} x2={at(to)} y2={py(numberAt(rows[to]!, spec.key))} />);
      }
    }
    return out;
  };

  /** A present point with no present neighbour draws no line, so it gets a marker of its own (hollow when partial). */
  const isolated = (spec: SeriesSpec, end: number) => {
    const out: ReactElement[] = [];
    rows.forEach((_, i) => {
      if (i === end || !drawn(i, spec.key)) return;
      const lonely = (j: number) => !drawn(j, spec.key) || !joined(Math.max(i, j));
      if (lonely(i - 1) && lonely(i + 1)) out.push(marker(spec, i, isPartialRow(data, i)));
    });
    return out;
  };

  const table = (
    <TableView data={data} label={label} formats={formats} partialLabels={words.partialLabels} keys={tableKeys(props)} labels={tableLabels(specs, props.labels)} />
  );

  return (
    <ChartFrame label={label} titleAs={titleAs} view={props.view} defaultView={props.defaultView} onViewChange={props.onViewChange}
      legend={legend} empty={rows.length === 0} words={words}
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
              {py(0) >= 0 && py(0) <= plotH ? <line className={styles.baseline} x1={0} x2={plotW} y1={py(0)} y2={py(0)} /> : null}
              {time?.marks.map((x, k) => <path key={k} className={styles.cut} data-psi-chart-cut="" d={cutMark(x, plotH)} />)}
              {categories.map(({ x, text }, k) => (
                <text key={k} className={styles.tick} x={x} y={plotH + space.tickOffset} textAnchor="middle">{text}</text>
              ))}
              {a !== null ? <line className={styles.crosshair} x1={at(a)} x2={at(a)} y1={0} y2={plotH} /> : null}
              {specs.map((spec) => (
                <g key={spec.key}>
                  <LinePath data={stops} x={(i) => at(i ?? 0)} y={(i) => py(numberAt(rows[i ?? 0]!, spec.key))}
                    defined={(i) => i !== null && drawn(i, spec.key) && !isPartialRow(data, i)}
                    className={strokeClass(spec, spec.kind === "compare" && "dashed")} />
                  {partialSegments(spec)}
                </g>
              ))}
              {a !== null
                ? present(a).filter((spec) => drawn(a, spec.key)).map((spec) => marker(spec, a, isPartialRow(data, a)))
                : ends.flatMap(({ spec, i }) => [...isolated(spec, i), marker(spec, i, isPartialRow(data, i))])}
              {direct && spread
                ? ends.map(({ spec, i }, k) => (
                    <text key={spec.key} className={styles.directLabel} x={at(i) + step / 2 + 8} y={spread[k]} dy="0.32em">{spec.label}</text>
                  ))
                : null}
              {rows.map((_, i) => {
                const [from, to] = time ? time.hit(i) : [at(i) - step / 2, null];
                return <rect key={i} className={styles.hit} x={from} y={0} width={to === null ? step : to - from} height={plotH} onPointerEnter={() => active.point(i)} />;
              })}
            </g>
          </svg>
        ) : null}
      </Plot>
    </ChartFrame>
  );
}
