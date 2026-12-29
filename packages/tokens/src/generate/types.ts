import type { BrandFonts } from "../themes/customers/index.js";

export type ChromaWord = "muted" | "calm" | "balanced" | "vivid" | "electric";
export type RadiusRung = 4 | 6 | 8 | 12;

export const RADIUS_RUNGS: readonly RadiusRung[] = [4, 6, 8, 12];
export const CHROMA_WORDS: readonly ChromaWord[] = [
  "muted",
  "calm",
  "balanced",
  "vivid",
  "electric",
];

/** A colour's tint without its lightness. */
export interface BrandTint {
  c: number;
  h: number;
}

/**
 * Colours a brand brings itself, in place of the ones its hue would give (D236). Each is an anchor and
 * not a promise: what the solver checks, it may still move.
 */
export interface BrandAnchors {
  /** The fill of a main button, a selected box, a switch that is on. Kept as it is in a member where it
   * reads 3:1 on the page and on a card, and a white label reads on it at 4.5:1, or a dark one at 4.65:1
   * while it is pressed. Otherwise only its lightness moves, and no further than it must. Links and other accent text take its hue and chroma. */
  accent?: { l: number } & BrandTint;
  /** Tints the light page, and the text of the dark one. */
  paper?: BrandTint;
  /** Tints the text of the light page, and the dark page itself. */
  ink?: BrandTint;
}

/**
 * The whole contract between a prompt and a theme (D57). Every producer of one
 * is untrusted — the model behind /api/theme returns this, never colours, so
 * nothing can reach a rendered colour without passing through the AA solver.
 *
 * `mode` is a presentation hint, not a derivation input: both members of the
 * pair are always derived, and `mode` only decides which is shown first.
 */
export interface BrandVector {
  hue: number;
  chroma: ChromaWord;
  mode: "light" | "dark";
  radius: RadiusRung;
  fonts?: BrandFonts;
  /** D236. `hue` and `chroma` still say what the brand is without them, and tint what they leave out. */
  anchors?: BrandAnchors;
  name: string;
}

const FONT_ROLES = ["sans", "serif", "mono", "display", "heading"] as const;

function isFonts(value: unknown): value is BrandFonts {
  if (typeof value !== "object" || value === null) return false;
  return Object.entries(value).every(
    ([k, v]) =>
      (FONT_ROLES as readonly string[]).includes(k) && typeof v === "string",
  );
}

const inRange = (value: unknown, min: number, max: number) =>
  typeof value === "number" && Number.isFinite(value) && value >= min && value <= max;

const isTint = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && inRange((v as BrandTint).c, 0, 0.4) && inRange((v as BrandTint).h, 0, 360);

function isAnchors(value: unknown): value is BrandAnchors {
  if (typeof value !== "object" || value === null) return false;
  return Object.entries(value).every(
    ([role, v]) => v === undefined || (role === "paper" || role === "ink" ? isTint(v) : role === "accent" && isTint(v) && inRange(v.l, 0, 1)),
  );
}

/** Schema check over a closed set. Anything failing this is discarded and the
 * local derivation stands — see api/theme.ts and the promo boot script. */
export function isBrandVector(value: unknown): value is BrandVector {
  if (typeof value !== "object" || value === null) return false;
  const v = value as Record<string, unknown>;
  if (typeof v.hue !== "number" || !Number.isFinite(v.hue)) return false;
  if (v.hue < 0 || v.hue >= 360) return false;
  if (!CHROMA_WORDS.includes(v.chroma as ChromaWord)) return false;
  if (v.mode !== "light" && v.mode !== "dark") return false;
  if (!RADIUS_RUNGS.includes(v.radius as RadiusRung)) return false;
  // The length bound is not cosmetic: `name` becomes a filename and a
  // TypeScript identifier, and this guard is the only thing between an
  // untrusted producer and both. parsePrompt's own slugify caps at 48.
  if (typeof v.name !== "string" || v.name.length > 64) return false;
  // Single interior hyphens only — no consecutive, no trailing. The looser
  // `^[a-z][a-z0-9-]*$` admitted `a--b` and `ab-`, which `serialize.ts`'s
  // `ident()` turned into `a-B` and `ab-`: literal hyphens inside a TypeScript
  // identifier, i.e. an emitted `customers/<name>.ts` that does not parse.
  // parsePrompt's slugify already collapses runs and strips trailing hyphens,
  // so nothing it produces is affected — this closes the untrusted path (the
  // model-supplied name in api/theme.ts, and stored brands).
  if (!/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(v.name)) return false;
  if (v.fonts !== undefined && !isFonts(v.fonts)) return false;
  if (v.anchors !== undefined && !isAnchors(v.anchors)) return false;
  return true;
}
