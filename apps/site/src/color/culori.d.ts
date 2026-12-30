/** What the color map uses of culori, which ships no types. */
declare module "culori" {
  export interface Color {
    mode: string;
    l?: number;
    c?: number;
    h?: number;
  }
  export function parse(color: string): Color | undefined;
  /** The color with as much of its chroma as `gamut` has. */
  export function clampChroma(color: Color, mode: string, gamut?: string): Color;
  export function inGamut(gamut: string): (color: Color | string) => boolean;
  export function displayable(color: Color | string): boolean;
  /** The color at a share of the way from the first to the last. */
  export function interpolate(colors: Array<Color | string>, mode: string): (share: number) => Color;
  export function formatHex(color: Color | string): string | undefined;
  export function differenceCiede2000(): (a: Color | string, b: Color | string) => number;
  export function wcagContrast(a: Color | string, b: Color | string): number;
}
