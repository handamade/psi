import {
  Button, Field, Input, Segment, SegmentedControl, Stack, Table, TableBody, TableCell, TableContainer,
  TableHead, TableHeaderCell, TableRow, Text,
} from "@handamade/psi-react";
import { CHART_DELTA_E_FLOOR, closestPair } from "@handamade/psi-tokens/generate";
import { useMemo, useState, type CSSProperties } from "react";
import { allRows, contextFor } from "../colour/grid.js";
import { MAX_OPTIMISE, optimiseSteps } from "../colour/optimise.js";
import { resolveChroma, solvePick } from "../colour/solve.js";
import { minPair, simulate, VIEWS, worstMatrix, type View } from "../colour/vision.js";
import { token } from "../data/themes.js";
import { psiSeriesPicks } from "../state/defaults.js";
import type { LabState } from "../state/types.js";

type Update = (fn: (s: LabState) => LabState) => void;
const move = <T,>(xs: T[], i: number, d: number) => { const ys = [...xs]; const [x] = ys.splice(i, 1); ys.splice(i + d, 0, x!); return ys; };
const columns = (n: number) => ({ "--lab-n": n }) as CSSProperties;

export function Workbench({ state, update, onSelect }: { state: LabState; update: Update; onSelect: (id: string) => void }) {
  const rows = useMemo(() => allRows(state.theme, state.rows, state.rowOrder), [state.theme, state.rows, state.rowOrder]);
  const ctx = useMemo(() => contextFor(state.theme, state.surface, rows), [state.theme, state.surface, rows]);
  const solved = useMemo(() => state.picks.map((p) => solvePick(p, ctx)), [state.picks, ctx]);
  const hexes = solved.map((s) => s.hex);
  const worst = hexes.length >= 2 ? closestPair(hexes) : null;
  const shipped = closestPair([1, 2, 3, 4, 5, 6].map((i) => token(state.theme, `dataSeries${i}`).hex));
  const matrix = useMemo(() => worstMatrix(hexes), [hexes.join()]);
  const [chartView, setChartView] = useState<View>("normal");
  const tooMany = state.picks.length > MAX_OPTIMISE;

  const optimise = () => {
    const series = state.picks.map((p) => ({ h: p.h, c: resolveChroma(p.chroma, p.h, p.target, ctx) }));
    const { targets } = optimiseSteps(series, state.optimiseSteps, ctx.surfaces, ctx.direction);
    // Optimising fixes each pick's chroma at what it resolved to, so the result is what was scored.
    update((s) => ({ ...s, picks: s.picks.map((p, i) => ({ ...p, target: targets[i]!, chroma: series[i]!.c })) }));
  };

  return (
    <section aria-label="Chart workbench">
      <Stack gap={16}>
        <Stack gap={8}>
          {state.picks.map((p, i) => (
            <div key={p.id} className="lab-series">
              <Button variant="ghost" size={24} onClick={() => onSelect(p.id)}>{i + 1}. {p.name}</Button>
              <div className="lab-swatch" style={{ background: solved[i]!.hex }} />
              <Text className={solved[i]!.contrast < 3 ? "lab-flag" : undefined}>
                {solved[i]!.contrast.toFixed(2)}:1 {solved[i]!.contrast >= 3 ? "passes 3:1" : "fails 3:1"}
              </Text>
              <div className="lab-series-move">
                <Button variant="ghost" size={24} disabled={i === 0} onClick={() => update((s) => ({ ...s, picks: move(s.picks, i, -1) }))} aria-label={`Move ${p.name} up`}>↑</Button>
                <Button variant="ghost" size={24} disabled={i === state.picks.length - 1} onClick={() => update((s) => ({ ...s, picks: move(s.picks, i, 1) }))} aria-label={`Move ${p.name} down`}>↓</Button>
              </div>
            </div>
          ))}
        </Stack>

        {VIEWS.map((v) => {
          const m = minPair(hexes, v);
          return (
            <div key={v} className="lab-strip" style={columns(Math.max(1, hexes.length))}>
              <Text>{v}</Text>
              {hexes.map((h, i) => <div key={i} className="lab-swatch" style={{ background: simulate(h, v) }} />)}
              <Text className={m && m.deltaE < state.threshold ? "lab-flag" : undefined}>
                {m ? `min ΔE ${m.deltaE.toFixed(1)} (${m.a} and ${m.b})${m.deltaE < state.threshold ? " · below threshold" : ""}` : "—"}
              </Text>
            </div>
          );
        })}

        <Text>
          {worst ? `Worst ΔE ${worst.deltaE.toFixed(1)}, series ${worst.a} and ${worst.b}, ${worst.view}` : "Add two picks to compare them."}
          {worst && worst.deltaE < CHART_DELTA_E_FLOOR && " · under the gate's floor"}
          {` · Psi ships ${shipped.deltaE.toFixed(1)} on ${state.theme}`}
        </Text>

        <Field label="Threshold (ΔE)" labelPosition="start">
          <Input type="number" step="0.5" value={state.threshold} onChange={(e) => update((s) => ({ ...s, threshold: Number(e.target.value) }))} />
        </Field>

        <Stack gap={8}>
          <Button onClick={optimise} disabled={tooMany || state.picks.length < 2}>Optimise steps</Button>
          {tooMany && <Text tone="secondary">Past 8 series, colour alone can't keep them apart: add labels or patterns.</Text>}
          <Button variant="neutral-subtle" onClick={() => update((s) => ({ ...s, picks: psiSeriesPicks(s.theme) }))}>Reset to Psi's series</Button>
        </Stack>

        {hexes.length >= 2 && (
          <TableContainer>
            <Table size={32}>
              <TableHead><TableRow><TableHeaderCell>ΔE (worst view)</TableHeaderCell>{hexes.map((_, j) => <TableHeaderCell key={j}>{j + 1}</TableHeaderCell>)}</TableRow></TableHead>
              <TableBody>
                {matrix.map((row, i) => (
                  <TableRow key={i}>
                    <TableHeaderCell>{i + 1}</TableHeaderCell>
                    {row.map((d, j) => {
                      const closest = !!worst && ((worst.a === i + 1 && worst.b === j + 1) || (worst.a === j + 1 && worst.b === i + 1));
                      return (
                        <TableCell key={j} numeric className={closest ? "lab-flag" : undefined}>
                          {Number.isFinite(d) ? d.toFixed(1) : "—"}{closest ? " *" : ""}
                        </TableCell>
                      );
                    })}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        )}
        {hexes.length >= 2 && <Text tone="secondary">* closest pair</Text>}

        <SegmentedControl aria-label="Chart vision" value={chartView} onValueChange={(v) => setChartView(v as View)}>
          {VIEWS.map((v) => <Segment key={v} value={v}>{v}</Segment>)}
        </SegmentedControl>
        <div className="lab-charts">
          {(state.surface === "chart" ? ["primary", "secondary"] : ["primary"]).map((surface) => (
            <SampleCharts key={surface} hexes={hexes.map((h) => simulate(h, chartView))}
              className={state.surface === "chart" && surface === "secondary" ? "lab-chart-on-secondary" : "lab-chart-on-primary"} />
          ))}
        </div>
      </Stack>
    </section>
  );
}

function SampleCharts({ hexes, className }: { hexes: string[]; className: string }) {
  const w = 320, h = 120;
  return (
    <div className={className}>
      <svg viewBox={`0 0 ${w} ${h}`} role="img" aria-label="Sample line chart">
        {hexes.map((c, i) => (
          <polyline key={i} fill="none" stroke={c} strokeWidth={2.5}
            points={Array.from({ length: 9 }, (_, k) => `${10 + k * 37.5},${h / 2 + (h / 2 - 12) * Math.sin(k * 0.9 + i * 1.1)}`).join(" ")} />
        ))}
      </svg>
      <svg viewBox={`0 0 ${w} ${h}`} role="img" aria-label="Sample stacked bar chart">
        {[0, 1, 2, 3, 4].map((col) => {
          let y = h - 8;
          return hexes.map((c, i) => {
            const seg = 6 + ((col * 7 + i * 5) % 11) * 1.6;
            y -= seg;
            return <rect key={`${col}-${i}`} x={16 + col * 60} y={y} width={40} height={seg} fill={c} />;
          });
        })}
      </svg>
    </div>
  );
}
