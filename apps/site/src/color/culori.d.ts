/** The few functions of culori this folder calls. It ships no types (tokens has a shim of its own). */
declare module "culori" {
  interface Color {
    mode: string;
    l?: number;
    c?: number;
    h?: number;
  }
  export function clampChroma(color: Color, mode?: string, gamut?: "rgb" | "p3"): Color;
  export function wcagContrast(a: Color | string, b: Color | string): number;
}
