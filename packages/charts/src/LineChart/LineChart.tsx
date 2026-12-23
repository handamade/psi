import { scaleLinear, scalePoint } from "@visx/scale";
import { LinePath } from "@visx/shape";
import type { ReactElement } from "react";
import { ChartTable } from "../ChartTable/ChartTable";
import { ChartFrame } from "../internal/ChartFrame";
import { categoryTitle, tableKeys, tableLabels, valueAxis, valueDomain } from "../internal/chartData";
import { column, isMissing, isPartialRow, numberAt } from "../internal/columns";
import { cx } from "../internal/cx";
import { formatAxisLabel, formatCell, formatTick } from "../internal/format";
import { labelEvery } from "../internal/geometry";
import { spreadLabels } from "../internal/labels";
import { TipContent, type LegendItem } from "../internal/Legend";
import { markerPath } from "../internal/markers";
import { Plot } from "../internal/Plot";
import { buildSeries, readoutText, slotName, type SeriesSpec } from "../internal/series";
import { useActivePoint } from "../internal/useActivePoint";
import { useChartWidth } from "../internal/useChartWidth";
import { useDevWarnings } from "../internal/useDevWarnings";
import { DEFAULT_PARTIAL_LABELS, type ChartProps } from "../types";
import styles from "../internal/chart.module.css";

export type LineChartProps = ChartProps;

const MARGIN = { top: 8, right: 16, bottom: 24, left: 56 };
const LABEL_GAP = 16;
const CHAR_W = 7;
/** The most room the right margin gives a direct label; a longer label falls back to the legend. */
const LABEL_MAX = 160;
const LABEL_PAD = 12;
const MIN_PLOT = 160;

/** Lines by category (D166): series 1 to 6, each with its own marker shape and a direct label at its end when there is room (otherwise a legend); Other muted; a comparison dashed. One tab stop: arrow keys read each category through PointTooltip's live region. Switches to a ChartTable. */
export function LineChart(props: LineChartProps) {
  const {
    data, label, x, locale, titleAs = "span", chartTabLabel = "Chart", tableTabLabel = "Table", emptyLabel = "No data",
    keysLabel = "Use the arrow keys to read values.", partialLabels = DEFAULT_PARTIAL_LABELS,
  } = props;
  const height = props.height ?? 240;
  const [measureRef, width] = useChartWidth(props.width);
  const rows = data.rows;
  const active = useActivePoint(rows.length);
  const xCol = column(data, x);
  const { specs, warnings } = buildSeries(data, {
    series: props.series, other: props.other, compare: props.compare, labels: props.labels,
    allowCompare: true, compareRule: "needs exactly one series",
  });
  useDevWarnings(warnings);
  const valueCol = specs[0]!.column;

  const plotH = Math.max(0, height - MARGIN.top - MARGIN.bottom);
  const values = rows.flatMap((r) => specs.filter((s) => !isMissing(r, s.key)).map((s) => numberAt(r, s.key)));
  const py = scaleLinear<number>({ domain: valueDomain(values, valueCol, locale), range: [plotH, 0], nice: true });

  const lastIndex = (s: SeriesSpec) => {
    for (let i = rows.length - 1; i >= 0; i--) if (!isMissing(rows[i]!, s.key)) return i;
    return -1;
  };
  const ends = specs.map((spec) => ({ spec, i: lastIndex(spec) })).filter((e) => e.i >= 0);
  const wantedLabelW = Math.max(0, ...ends.map((e) => e.spec.label.length)) * CHAR_W + LABEL_PAD;
  const labelW = Math.min(LABEL_MAX, wantedLabelW);
  const spread = ends.length > 1 ? spreadLabels(ends.map((e) => py(numberAt(rows[e.i]!, e.spec.key))), LABEL_GAP, 0, plotH) : null;
  const direct = spread !== null && wantedLabelW <= LABEL_MAX && width - MARGIN.left - MARGIN.right - labelW >= MIN_PLOT;
  const right = MARGIN.right + (direct ? labelW : 0);
  const plotW = Math.max(0, width - MARGIN.left - right);
  const legend: LegendItem[] | undefined = specs.length > 1 && !direct ? specs.map((spec) => ({ spec, mark: "line" })) : undefined;

  const keys = rows.map((_, i) => String(i));
  const px = scalePoint<string>({ domain: keys, range: [0, plotW], padding: 0.5 });
  const at = (i: number) => px(String(i)) ?? 0;
  const step = px.step();
  const { ticks, domainMax } = valueAxis(py, valueCol, locale);
  const every = labelEvery(rows.length, plotW);

  const titleAt = (i: number) => categoryTitle(data, x, xCol, i, locale, partialLabels);
  const present = (i: number) => specs.filter((s) => !isMissing(rows[i]!, s.key));
  const a = active.active;
  let tooltip: { x: number; y: number; content: ReactElement } | null = null;
  let readout = "";
  if (a !== null) {
    const here = present(a);
    const peak = here.length ? Math.max(...here.map((s) => numberAt(rows[a]!, s.key))) : 0;
    tooltip = {
      x: MARGIN.left + at(a),
      y: MARGIN.top + py(peak),
      content: <TipContent title={titleAt(a)} rows={here.map((spec) => ({ spec, value: formatCell(rows[a]![spec.key], spec.column, locale) }))} mark="line" />,
    };
    readout = readoutText(titleAt(a), here.map((s) => ({ label: s.label, value: formatCell(rows[a]![s.key], s.column, locale) })));
  }

  const strokeClass = (spec: SeriesSpec, dashed: boolean) => cx(styles.line, styles.stroke, styles[slotName(spec.slot)], dashed && styles.dashed);
  const marker = (spec: SeriesSpec, i: number, hollow: boolean) => (
    <path key={`${spec.key}-${i}`} data-shape={spec.shape} d={markerPath(spec.shape, at(i), py(numberAt(rows[i]!, spec.key)), 4)}
      className={hollow || spec.hollow ? cx(styles.hollow, styles.stroke, styles[slotName(spec.slot)]) : cx(styles.marker, styles.fill, styles[slotName(spec.slot)])} />
  );

  /** Dashed connectors into and out of each partial point, so an incomplete bucket never reads as a full one. */
  const partialSegments = (spec: SeriesSpec) => {
    const seen = new Set<string>();
    const out: ReactElement[] = [];
    for (const i of data.partial?.rows ?? []) {
      if (i < 0 || i >= rows.length || isMissing(rows[i]!, spec.key)) continue;
      for (const j of [i - 1, i + 1]) {
        if (j < 0 || j >= rows.length || isMissing(rows[j]!, spec.key)) continue;
        const id = `${Math.min(i, j)}-${Math.max(i, j)}`;
        if (seen.has(id)) continue;
        seen.add(id);
        const [from, to] = j < i ? [j, i] : [i, j];
        out.push(<line key={id} className={strokeClass(spec, true)} x1={at(from)} y1={py(numberAt(rows[from]!, spec.key))} x2={at(to)} y2={py(numberAt(rows[to]!, spec.key))} />);
      }
    }
    return out;
  };

  /** A present point with no present neighbour draws no line, so it gets a marker of its own (hollow when partial). */
  const isolated = (spec: SeriesSpec, end: number) => {
    const out: ReactElement[] = [];
    rows.forEach((r, i) => {
      if (i === end || isMissing(r, spec.key)) return;
      const lonely = (j: number) => j < 0 || j >= rows.length || isMissing(rows[j]!, spec.key);
      if (lonely(i - 1) && lonely(i + 1)) out.push(marker(spec, i, isPartialRow(data, i)));
    });
    return out;
  };

  const table = (
    <ChartTable data={data} label={label} locale={locale} partialLabels={partialLabels}
      keys={tableKeys(props)} labels={tableLabels(specs)} />
  );

  return (
    <ChartFrame label={label} titleAs={titleAs} view={props.view} defaultView={props.defaultView} onViewChange={props.onViewChange}
      legend={legend} empty={rows.length === 0} emptyLabel={emptyLabel} chartTabLabel={chartTabLabel} tableTabLabel={tableTabLabel}
      table={table} className={props.className}>
      <Plot label={label} keysLabel={keysLabel} active={active} readout={readout} tooltip={tooltip} measureRef={measureRef} announce={props.announce} onAnnounce={props.onAnnounce}>
        {width > 0 && rows.length > 0 ? (
          <svg className={styles.svg} width={width} height={height} aria-hidden="true">
            <g transform={`translate(${MARGIN.left},${MARGIN.top})`}>
              {ticks.map((t) => (
                <g key={t}>
                  <line className={styles.grid} x1={0} x2={plotW} y1={py(t)} y2={py(t)} />
                  <text className={styles.tick} x={-8} y={py(t)} dy="0.32em" textAnchor="end">{formatTick(t, valueCol, domainMax, locale)}</text>
                </g>
              ))}
              <line className={styles.baseline} x1={0} x2={plotW} y1={py(0)} y2={py(0)} />
              {rows.map((row, i) =>
                i % every === 0 ? (
                  <text key={i} className={styles.tick} x={at(i)} y={plotH + 16} textAnchor="middle">{formatAxisLabel(row[x], xCol, locale)}</text>
                ) : null,
              )}
              {a !== null ? <line className={styles.crosshair} x1={at(a)} x2={at(a)} y1={0} y2={plotH} /> : null}
              {specs.map((spec) => (
                <g key={spec.key}>
                  <LinePath data={rows} x={(_, i) => at(i)} y={(r) => py(numberAt(r, spec.key))}
                    defined={(r, i) => !isMissing(r, spec.key) && !isPartialRow(data, i)}
                    className={strokeClass(spec, spec.kind === "compare")} />
                  {partialSegments(spec)}
                </g>
              ))}
              {a !== null
                ? present(a).map((spec) => marker(spec, a, isPartialRow(data, a)))
                : ends.flatMap(({ spec, i }) => [...isolated(spec, i), marker(spec, i, isPartialRow(data, i))])}
              {direct && spread
                ? ends.map(({ spec }, k) => (
                    <text key={spec.key} className={styles.directLabel} x={plotW + 8} y={spread[k]} dy="0.32em">{spec.label}</text>
                  ))
                : null}
              {rows.map((_, i) => (
                <rect key={i} className={styles.hit} x={at(i) - step / 2} y={0} width={step} height={plotH} onPointerEnter={() => active.point(i)} />
              ))}
            </g>
          </svg>
        ) : null}
      </Plot>
    </ChartFrame>
  );
}
