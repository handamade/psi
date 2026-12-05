import { Button, Field, IconButton, Input } from "@handamade/psi-react";
import { parseColor } from "@handamade/psi-tokens/generate";
import { useEffect, useMemo, useRef, useState } from "react";
import { allRows, buildGrid, contextFor, rowFor, type Cell } from "../colour/grid.js";
import { tokenPins, type Pin } from "../colour/pins.js";
import { logPos } from "../colour/scale.js";
import { solvePick } from "../colour/solve.js";
import type { LabState, Row } from "../state/types.js";

type Update = (fn: (s: LabState) => LabState) => void;
const WCAG_MARKS = new Set([3, 4.5]);
const PIN_LABEL_PX = 140;
const DEFAULT_TRACK_PX = 400;

/** Greedy lane per position (0..1): the lowest lane whose last pin is at least `minGap` to the left. Returns lanes in input order. */
export function assignLanes(positions: number[], minGap: number): number[] {
  const order = positions.map((_, i) => i).sort((a, b) => positions[a]! - positions[b]!);
  const lastInLane: number[] = [];
  const lanes: number[] = new Array<number>(positions.length).fill(0);
  for (const i of order) {
    const x = positions[i]!;
    let lane = lastInLane.findIndex((last) => x - last >= minGap);
    if (lane === -1) lane = lastInLane.length;
    lastInLane[lane] = x;
    lanes[i] = lane;
  }
  return lanes;
}

export function SwatchLines({ state, update, onSelect }: { state: LabState; update: Update; selected: string | null; onSelect: (id: string) => void }) {
  const rows = useMemo(() => allRows(state.theme, state.rows, state.rowOrder, state.picks), [state.theme, state.rows, state.rowOrder, state.picks]);
  const ctx = useMemo(() => contextFor(state.theme, state.surface, rows), [state.theme, state.surface, rows]);
  const grid = useMemo(() => buildGrid(rows, state.steps, state.chroma, ctx), [rows, state.steps, state.chroma, ctx]);
  const pins = useMemo(() => tokenPins(state.theme, rows, ctx.surfaces), [state.theme, rows, ctx.surfaces]);
  const pickContrast = useMemo(() => new Map(state.picks.map((p) => [p.id, solvePick(p, ctx).contrast])), [state.picks, ctx]);
  const min = state.steps[0]!;
  const max = state.steps[state.steps.length - 1]!;
  const [newHue, setNewHue] = useState("");
  const [error, setError] = useState<string | null>(null);

  const addRow = () => {
    const n = Number(newHue);
    const h = Number.isFinite(n) && newHue.trim() !== "" ? ((n % 360) + 360) % 360 : parseColor(newHue)?.h;
    if (h === undefined) { setError("Type a hue angle, or paste a hex or oklch() colour that has a hue."); return; }
    setError(null);
    update((s) => ({ ...s, rows: [...s.rows, { id: `row-${Date.now()}`, name: `hue ${Math.round(h)}`, h }] }));
    setNewHue("");
  };

  const pick = (row: Row, step: number) => {
    const id = `pick-${Date.now()}`;
    // A neutral-row cell is solved at the row's own chroma, so the pick keeps it.
    update((s) => ({ ...s, picks: [...s.picks, { id, name: row.name, h: row.h, target: step, chroma: row.fixedC ?? s.chroma }] }));
    onSelect(id);
  };

  return (
    <section aria-label="Swatch lines">
      <div className="lab-lines">
        <span />
        <div className="lab-header">
          {state.steps.map((t) => <span key={t} className={WCAG_MARKS.has(t) ? "lab-wcag" : undefined}>{t}:1</span>)}
        </div>
        {rows.map((row, r) => (
          <RowLine key={row.id} row={row} cells={grid[r]!} update={update}
            pins={pins.filter((p) => p.rowId === row.id)}
            picks={state.picks.filter((p) => rowFor(rows, p.h)?.id === row.id)
              .map((p) => ({ id: p.id, name: p.name, contrast: pickContrast.get(p.id)! }))}
            pos={(ratio) => logPos(ratio, min, max)}
            onPick={(step) => pick(row, step)} onSelect={onSelect} />
        ))}
      </div>
      <Field label="Add a hue" description="An angle (0–360), or a hex or oklch() colour" error={error ?? undefined}>
        <Input value={newHue} onChange={(e) => setNewHue(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") addRow(); }} />
      </Field>
      <Button onClick={addRow}>Add row</Button>
    </section>
  );
}

function RowLine({ row, cells, pins, picks, pos, onPick, onSelect, update }: {
  row: Row;
  cells: Cell[];
  pins: Pin[];
  picks: { id: string; name: string; contrast: number }[];
  pos: (ratio: number) => number;
  onPick: (step: number) => void;
  onSelect: (id: string) => void;
  update: Update;
}) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [trackPx, setTrackPx] = useState(DEFAULT_TRACK_PX);
  useEffect(() => {
    const el = trackRef.current;
    if (!el) return;
    const measure = () => { if (el.clientWidth > 0) setTrackPx(el.clientWidth); };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const positions = [...pins.map((p) => pos(p.contrast)), ...picks.map((p) => pos(p.contrast))];
  const lanes = assignLanes(positions, PIN_LABEL_PX / trackPx);
  const laneCount = Math.max(1, ...lanes.map((l) => l + 1));
  const laneTop = (i: number) => `calc(var(--psi-space-16) * ${lanes[i]!})`;
  return (
    <>
      <div className="lab-row-label">
        {row.slot || row.implicit ? `${row.name} ${Math.round(row.h)}°` : (
          <>
            <Input aria-label="Row name" size={24} value={row.name}
              onChange={(e) => update((s) => ({ ...s, rows: s.rows.map((x) => x.id === row.id ? { ...x, name: e.target.value } : x) }))} />
            <IconButton aria-label={`Remove ${row.name}`} size={24} variant="ghost"
              onClick={() => update((s) => ({ ...s, rows: s.rows.filter((x) => x.id !== row.id) }))}>×</IconButton>
          </>
        )}
      </div>
      <div ref={trackRef} className="lab-track" style={{ paddingBlockStart: `calc(var(--psi-space-16) * ${laneCount})` }}>
        {cells.map((cell) => (
          <button key={cell.step} type="button" className="lab-cell" data-state={cell.solved.state}
            aria-label={`${row.name} at ${cell.step}:1${cell.solved.state === "reduced" ? ", chroma reduced" : cell.solved.state === "unreachable" ? ", unreachable" : ""}`}
            style={{ background: cell.solved.hex }}
            disabled={cell.solved.state === "unreachable"}
            title={`oklch(${cell.solved.l.toFixed(3)} ${cell.solved.c.toFixed(3)} ${cell.solved.h}) · ${cell.solved.hex} · ${cell.solved.contrast.toFixed(2)}:1${cell.solved.state === "reduced" ? " · chroma reduced" : ""}`}
            onClick={() => onPick(cell.step)} />
        ))}
        {pins.map((p, i) => (
          <span key={p.token} className="lab-pin" data-kind="token" style={{ insetInlineStart: `${pos(p.contrast) * 100}%`, insetBlockStart: laneTop(i) }}>
            │{p.token} {p.contrast.toFixed(2)}
          </span>
        ))}
        {picks.map((p, j) => (
          <button key={p.id} type="button" className="lab-pin" data-kind="pick" aria-label={`${p.name}, ${p.contrast.toFixed(2)}:1`}
            style={{ insetInlineStart: `${pos(p.contrast) * 100}%`, insetBlockStart: laneTop(pins.length + j) }}
            onClick={() => onSelect(p.id)}>◆{p.name}</button>
        ))}
      </div>
    </>
  );
}
