import { Button, Field, IconButton, Input } from "@handamade/psi-react";
import { parseColor } from "@handamade/psi-tokens/generate";
import { useMemo, useState } from "react";
import { allRows, buildGrid, contextFor, type Cell } from "../colour/grid.js";
import { tokenPins, type Pin } from "../colour/pins.js";
import { logPos } from "../colour/scale.js";
import { solvePick } from "../colour/solve.js";
import type { LabState, Row } from "../state/types.js";

type Update = (fn: (s: LabState) => LabState) => void;
const WCAG_MARKS = new Set([3, 4.5]);

export function SwatchLines({ state, update, onSelect }: { state: LabState; update: Update; selected: string | null; onSelect: (id: string) => void }) {
  const rows = useMemo(() => allRows(state.theme, state.rows, state.rowOrder), [state.theme, state.rows, state.rowOrder]);
  const ctx = useMemo(() => contextFor(state.theme, state.surface, rows), [state.theme, state.surface, rows]);
  const grid = useMemo(() => buildGrid(rows, state.steps, state.chroma, ctx), [rows, state.steps, state.chroma, ctx]);
  const pins = useMemo(() => tokenPins(state.theme, rows, ctx.surfaces), [state.theme, rows, ctx.surfaces]);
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

  const pick = (rowName: string, h: number, step: number) => {
    const id = `pick-${Date.now()}`;
    update((s) => ({ ...s, picks: [...s.picks, { id, name: rowName, h, target: step, chroma: s.chroma }] }));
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
            picks={state.picks.filter((p) => Math.abs(((p.h - row.h + 540) % 360) - 180) < 0.5)
              .map((p) => ({ id: p.id, name: p.name, contrast: solvePick(p, ctx).contrast }))}
            pos={(ratio) => logPos(ratio, min, max)}
            onPick={(step) => pick(row.name, row.h, step)} onSelect={onSelect} />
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
  return (
    <>
      <div className="lab-row-label">
        {row.slot ? `${row.name} ${Math.round(row.h)}°` : (
          <>
            <Input aria-label="Row name" size={24} value={row.name}
              onChange={(e) => update((s) => ({ ...s, rows: s.rows.map((x) => x.id === row.id ? { ...x, name: e.target.value } : x) }))} />
            <IconButton aria-label={`Remove ${row.name}`} size={24} variant="ghost"
              onClick={() => update((s) => ({ ...s, rows: s.rows.filter((x) => x.id !== row.id) }))}>×</IconButton>
          </>
        )}
      </div>
      <div className="lab-track">
        {cells.map((cell) => (
          <button key={cell.step} type="button" className="lab-cell" data-state={cell.solved.state}
            style={{ background: cell.solved.hex }}
            disabled={cell.solved.state === "unreachable"}
            title={`oklch(${cell.solved.l.toFixed(3)} ${cell.solved.c.toFixed(3)} ${cell.solved.h}) · ${cell.solved.hex} · ${cell.solved.contrast.toFixed(2)}:1${cell.solved.state === "reduced" ? " · chroma reduced" : ""}`}
            onClick={() => onPick(cell.step)} />
        ))}
        {pins.map((p) => (
          <span key={p.token} className="lab-pin" data-kind="token" style={{ insetInlineStart: `${pos(p.contrast) * 100}%` }}>
            │{p.token} {p.contrast.toFixed(2)}
          </span>
        ))}
        {picks.map((p) => (
          <button key={p.id} type="button" className="lab-pin" data-kind="pick" style={{ insetInlineStart: `${pos(p.contrast) * 100}%` }}
            onClick={() => onSelect(p.id)}>◆{p.name}</button>
        ))}
      </div>
    </>
  );
}
