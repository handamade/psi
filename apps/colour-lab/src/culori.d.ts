/** culori 4 ships no type declarations. Declared narrowly: only what this app
 * and @handamade/psi-tokens/generate's declarations use. */
declare module "culori" {
  export interface Oklch { mode: "oklch"; l: number; c: number; h?: number; alpha?: number }
  export interface Rgb { mode: "rgb"; r: number; g: number; b: number; alpha?: number }
  export interface Oklab { mode: "oklab"; l: number; a: number; b: number; alpha?: number }
  export function formatHex(color: string | Oklch | Rgb): string | undefined;
  export function oklab(color: string | Oklch | Rgb): Oklab | undefined;
  export function clampChroma(color: Oklch, mode: "oklch"): Oklch;
  export function displayable(color: string | Oklch | Rgb): boolean;
  export function filterDeficiencyProt(severity?: number): (color: string | Oklch | Rgb) => Rgb;
  export function filterDeficiencyDeuter(severity?: number): (color: string | Oklch | Rgb) => Rgb;
  export function filterDeficiencyTrit(severity?: number): (color: string | Oklch | Rgb) => Rgb;
}
