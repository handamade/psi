import { SURFACES, THEME_NAMES, type LabState } from "./types.js";

export function encode(state: LabState): string {
  const bytes = new TextEncoder().encode(JSON.stringify(state));
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

const isChroma = (x: unknown) => typeof x === "number" || x === "max" || x === "even";
const isNumbers = (x: unknown) => Array.isArray(x) && x.every((n) => typeof n === "number");

function isLabState(x: unknown): x is LabState {
  const s = x as LabState;
  return !!s && s.v === 1
    && THEME_NAMES.includes(s.theme) && SURFACES.includes(s.surface)
    && isNumbers(s.steps) && isNumbers(s.optimiseSteps) && typeof s.threshold === "number"
    && isChroma(s.chroma) && (s.rowOrder === "hue" || s.rowOrder === "added")
    && Array.isArray(s.rows) && s.rows.every((r) => typeof r.id === "string" && typeof r.name === "string" && typeof r.h === "number")
    && Array.isArray(s.picks) && s.picks.every((p) => typeof p.id === "string" && typeof p.name === "string"
      && typeof p.h === "number" && typeof p.target === "number" && isChroma(p.chroma));
}

/** A state from a URL hash, or null when it can't be read. */
export function decode(hash: string): LabState | null {
  const raw = hash.replace(/^#/, "");
  if (!raw) return null;
  try {
    const b64 = raw.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(raw.length / 4) * 4, "=");
    const bin = atob(b64);
    const json = new TextDecoder().decode(Uint8Array.from(bin, (ch) => ch.charCodeAt(0)));
    const parsed: unknown = JSON.parse(json);
    return isLabState(parsed) ? parsed : null;
  } catch {
    return null;
  }
}
