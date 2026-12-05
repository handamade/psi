import { Field, Input, Segment, SegmentedControl, Select } from "@handamade/psi-react";
import { useState } from "react";
import { SURFACES, THEME_NAMES, type LabState } from "../state/types.js";

const SURFACE_LABEL: Record<string, string> = {
  chart: "Page + card", bgPrimary: "bgPrimary", bgSecondary: "bgSecondary",
  fillNeutral1: "fillNeutral1", fillNeutral2: "fillNeutral2", fillNeutral3: "fillNeutral3",
};

/** Distinct ratios in 1–21, ascending; fewer than two can't make a scale, so they parse to nothing. */
export const parseSteps = (text: string): number[] => {
  const steps = [...new Set(text.split(",").map((s) => Number(s.trim())).filter((n) => Number.isFinite(n) && n >= 1 && n <= 21))].sort((a, b) => a - b);
  return steps.length >= 2 ? steps : [];
};

export function TopBar({ state, update }: { state: LabState; update: (fn: (s: LabState) => LabState) => void }) {
  const [stepsText, setStepsText] = useState(state.steps.join(", "));
  const mode = typeof state.chroma === "number" ? "fixed" : state.chroma;
  return (
    <div className="lab-topbar">
      <SegmentedControl aria-label="Theme" value={state.theme}
        onValueChange={(v) => update((s) => ({ ...s, theme: v as LabState["theme"] }))}>
        {THEME_NAMES.map((t) => <Segment key={t} value={t}>{t}</Segment>)}
      </SegmentedControl>
      <Field label="Surface" labelPosition="start">
        <Select value={state.surface} onChange={(e) => update((s) => ({ ...s, surface: e.target.value as LabState["surface"] }))}>
          {SURFACES.map((s) => <option key={s} value={s}>{SURFACE_LABEL[s]}</option>)}
        </Select>
      </Field>
      <Field label="Steps" labelPosition="start" description="Contrast ratios, comma-separated">
        <Input value={stepsText} onChange={(e) => setStepsText(e.target.value)}
          onBlur={() => { const steps = parseSteps(stepsText); if (steps.length) update((s) => ({ ...s, steps })); setStepsText((steps.length ? steps : state.steps).join(", ")); }} />
      </Field>
      <SegmentedControl aria-label="Chroma" value={mode}
        onValueChange={(v) => update((s) => ({ ...s, chroma: v === "fixed" ? 0.08 : (v as "max" | "even") }))}>
        <Segment value="max">Max</Segment>
        <Segment value="even">Even</Segment>
        <Segment value="fixed">Fixed</Segment>
      </SegmentedControl>
      {typeof state.chroma === "number" && (
        <Input aria-label="Fixed chroma" type="number" step="0.001" min="0" max="0.37" value={state.chroma}
          onChange={(e) => { const c = Number(e.target.value); if (Number.isFinite(c)) update((s) => ({ ...s, chroma: c })); }} />
      )}
      <SegmentedControl aria-label="Row order" value={state.rowOrder}
        onValueChange={(v) => update((s) => ({ ...s, rowOrder: v as "hue" | "added" }))}>
        <Segment value="hue">By hue</Segment>
        <Segment value="added">As added</Segment>
      </SegmentedControl>
    </div>
  );
}
