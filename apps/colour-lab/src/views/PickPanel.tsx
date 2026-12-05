import { Button, CopyButton, Field, Input, Segment, SegmentedControl, Stack, Text } from "@handamade/psi-react";
import { useEffect, useMemo, useState } from "react";
import { allRows, contextFor } from "../colour/grid.js";
import { solvePick } from "../colour/solve.js";
import type { Chroma, LabState, Pick } from "../state/types.js";

type Update = (fn: (s: LabState) => LabState) => void;
const LOG_MIN = Math.log(1);
const LOG_MAX = Math.log(21);

const snap = (x: number) => Number(Math.min(21, Math.max(1, Math.round(x / 0.05) * 0.05)).toFixed(2));
const posToTarget = (pos: number) => snap(Math.exp(LOG_MIN + pos * (LOG_MAX - LOG_MIN)));
const targetToPos = (t: number) => (Math.log(t) - LOG_MIN) / (LOG_MAX - LOG_MIN);

/** Keeps the log-track position locally so arrow presses accumulate while the snapped target lags. */
function ContrastSlider({ pickId, target, onTarget }: { pickId: string; target: number; onTarget: (t: number) => void }) {
  const [pos, setPos] = useState(() => targetToPos(target));
  useEffect(() => {
    setPos((cur) => (posToTarget(cur) === target ? cur : targetToPos(target)));
  }, [pickId, target]);
  return (
    <Field label={`Contrast ${target.toFixed(2)}:1`} htmlFor="pick-contrast">
      <input id="pick-contrast" type="range" min={0} max={1} step={0.005} value={pos}
        onChange={(e) => { const next = Number(e.target.value); setPos(next); onTarget(posToTarget(next)); }} />
    </Field>
  );
}

export function PickPanel({ state, update, selected, onSelect }: { state: LabState; update: Update; selected: string | null; onSelect: (id: string | null) => void }) {
  const rows = useMemo(() => allRows(state.theme, state.rows, state.rowOrder, state.picks), [state.theme, state.rows, state.rowOrder, state.picks]);
  const ctx = useMemo(() => contextFor(state.theme, state.surface, rows), [state.theme, state.surface, rows]);
  const pick = state.picks.find((p) => p.id === selected);
  const solved = useMemo(() => (pick ? solvePick(pick, ctx) : null), [pick, ctx]);
  if (!pick || !solved) return <aside aria-label="Pick"><Text tone="secondary">Click a swatch to pick it.</Text></aside>;

  const set = (patch: Partial<Pick>) => update((s) => ({ ...s, picks: s.picks.map((p) => (p.id === pick.id ? { ...p, ...patch } : p)) }));
  const mode = typeof pick.chroma === "number" ? "fixed" : pick.chroma;
  const oklch = `oklch(${solved.l.toFixed(3)} ${solved.c.toFixed(3)} ${Math.round(solved.h)})`;
  const recipe = `{ h: ${Math.round(pick.h)}, target: ${pick.target}, chroma: ${typeof pick.chroma === "number" ? pick.chroma : JSON.stringify(pick.chroma)} }`;

  return (
    <aside aria-label="Pick">
      <Stack gap={12}>
        <Field label="Name"><Input value={pick.name} onChange={(e) => set({ name: e.target.value })} /></Field>
        <Field label={`Hue ${Math.round(pick.h)}°`} htmlFor="pick-hue">
          <input id="pick-hue" type="range" min={0} max={360} step={1} value={pick.h} onChange={(e) => set({ h: Number(e.target.value) })} />
        </Field>
        <SegmentedControl aria-label="Pick chroma" value={mode}
          onValueChange={(v) => set({ chroma: v === "fixed" ? solved.c : (v as Chroma) })}>
          <Segment value="max">Max</Segment><Segment value="even">Even</Segment><Segment value="fixed">Fixed</Segment>
        </SegmentedControl>
        {typeof pick.chroma === "number" && (
          <Field label={`Chroma ${pick.chroma.toFixed(3)}`} htmlFor="pick-chroma">
            <input id="pick-chroma" type="range" min={0} max={0.37} step={0.001} value={pick.chroma} onChange={(e) => set({ chroma: Number(e.target.value) })} />
          </Field>
        )}
        <ContrastSlider pickId={pick.id} target={pick.target} onTarget={(t) => set({ target: t })} />
        <div className="lab-swatch" style={{ background: solved.hex }} />
        <Text>L {solved.l.toFixed(3)} (solved) · {oklch} · {solved.hex}</Text>
        <Text tone="secondary">
          {solved.contrast.toFixed(2)}:1 against the surface
          {solved.state === "reduced" && " · chroma reduced: sRGB can't show the chroma asked for here"}
          {solved.state === "unreachable" && " · unreachable: no colour gets this far from this surface"}
        </Text>
        <Stack gap={8}>
          <CopyButton value={oklch} label="Copy oklch" variant="neutral" />
          <CopyButton value={solved.hex} label="Copy hex" variant="neutral" />
          <CopyButton value={recipe} label="Copy recipe" variant="neutral" />
        </Stack>
        <Button variant="danger-subtle" onClick={() => { update((s) => ({ ...s, picks: s.picks.filter((p) => p.id !== pick.id) })); onSelect(null); }}>
          Remove pick
        </Button>
      </Stack>
    </aside>
  );
}
