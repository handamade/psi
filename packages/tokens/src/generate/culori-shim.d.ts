/**
 * culori 4.x ships no type declarations (no `types` field, no .d.ts).
 * `src/generate` is the first code in this package that tsc type-checks --
 * everything else runs through untyped tsx -- so it is the first to need
 * these. Declared narrowly on purpose: a blanket `declare module "culori"`
 * would type the whole library as `any` and silence real mistakes in exactly
 * the file where the colour maths must be right.
 *
 * `rgb` is here for contrast-matrix.ts, which enters this program via
 * derive.ts. `differenceCiede2000` is here for gamut.ts, which enters it via
 * the D81 theme gate (src/theme/gate.ts). `oklab`, `displayable` and the
 * `filterDeficiency*` functions are here for `chart-series.ts` (D162).
 */
declare module "culori" {
  export interface Oklch {
    mode: "oklch";
    l: number;
    c: number;
    h?: number;
    alpha?: number;
  }

  export interface Rgb {
    mode: "rgb";
    r: number;
    g: number;
    b: number;
    alpha?: number;
  }

  export function wcagContrast(a: string | Oklch | Rgb, b: string | Oklch | Rgb): number;
  export function formatHex(color: string | Oklch | Oklab | Rgb): string | undefined;
  export function clampChroma(color: Oklch, mode?: string, rgbGamut?: string): Oklch;
  export function rgb(color: string | Oklch | Oklab | Rgb): Rgb | undefined;
  export function oklch(color: string | Oklch | Rgb): Oklch | undefined;
  /** Returns a ΔE2000 metric over two colours. */
  export function differenceCiede2000(): (a: string | Oklch | Rgb, b: string | Oklch | Rgb) => number;

  /** The colour at `t`, 0 to 1, on the way through `colors` in `mode`. */
  export function interpolate(colors: string[], mode: string): (t: number) => Oklab | Oklch | Rgb;

  export interface Oklab {
    mode: "oklab";
    l: number;
    a: number;
    b: number;
    alpha?: number;
  }
  export function oklab(color: string | Oklch | Oklab | Rgb): Oklab | undefined;
  /** True when the colour is inside sRGB without clamping. */
  export function displayable(color: string | Oklch | Oklab | Rgb): boolean;
  /** Colour-vision deficiency simulation (Machado et al.); severity 0..1. */
  export function filterDeficiencyProt(severity?: number): (color: string | Oklch | Rgb) => Rgb;
  export function filterDeficiencyDeuter(severity?: number): (color: string | Oklch | Rgb) => Rgb;
  export function filterDeficiencyTrit(severity?: number): (color: string | Oklch | Rgb) => Rgb;
}
