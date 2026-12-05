export type ThemeName = "light" | "dark" | "ember" | "acme";
export const THEME_NAMES: ThemeName[] = ["light", "dark", "ember", "acme"];

/** "chart" = bgPrimary and bgSecondary together, keeping the lower ratio (D162). */
export type SurfaceChoice = "chart" | "bgPrimary" | "bgSecondary" | "fillNeutral1" | "fillNeutral2" | "fillNeutral3";
export const SURFACES: SurfaceChoice[] = ["chart", "bgPrimary", "bgSecondary", "fillNeutral1", "fillNeutral2", "fillNeutral3"];

export type Chroma = number | "max" | "even";

/** A pick is a recipe. Lightness is never stored: it is solved so the pick
 * meets `target` against the current surface. */
export interface Pick { id: string; name: string; h: number; target: number; chroma: Chroma }

/** A swatch-line row. `fixedC` pins its chroma (the neutral row) and keeps it
 * out of the "even" minimum. `slot` rows come from the theme and can't be removed.
 * `implicit` rows exist only so a pick whose hue has no row still shows: they come and go with the picks. */
export interface Row { id: string; name: string; h: number; fixedC?: number; slot?: boolean; implicit?: boolean }

export interface LabState {
  v: 1;
  theme: ThemeName;
  surface: SurfaceChoice;
  steps: number[];
  chroma: Chroma;
  rowOrder: "hue" | "added";
  rows: Row[];          // added rows only; slot rows come from the theme
  picks: Pick[];        // in series order
  optimiseSteps: number[];
  threshold: number;
}
