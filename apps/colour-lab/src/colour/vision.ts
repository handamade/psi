import { closestPair, deltaE } from "@handamade/psi-tokens/generate";
import { filterDeficiencyDeuter, filterDeficiencyProt, filterDeficiencyTrit, formatHex } from "culori";

export type View = "normal" | "protanopia" | "deuteranopia" | "tritanopia";
export const VIEWS: View[] = ["normal", "deuteranopia", "protanopia", "tritanopia"];

// Same filters, same severity, as D162's closestPair.
const FILTERS: Record<Exclude<View, "normal">, (c: string) => string> = {
  protanopia: (c) => formatHex(filterDeficiencyProt(1)(c))!,
  deuteranopia: (c) => formatHex(filterDeficiencyDeuter(1)(c))!,
  tritanopia: (c) => formatHex(filterDeficiencyTrit(1)(c))!,
};

export function simulate(hex: string, view: View): string {
  return view === "normal" ? hex : FILTERS[view](hex);
}

export function minPair(hexes: string[], view: View): { a: number; b: number; deltaE: number } | null {
  if (hexes.length < 2) return null;
  const seen = hexes.map((h) => simulate(h, view));
  let best = { a: 0, b: 0, deltaE: Infinity };
  for (let i = 0; i < seen.length; i++)
    for (let j = i + 1; j < seen.length; j++) {
      const d = deltaE(seen[i]!, seen[j]!);
      if (d < best.deltaE) best = { a: i + 1, b: j + 1, deltaE: d };
    }
  return best;
}

/** Every pair at its worst across the four views; the gate's own measure per pair. */
export function worstMatrix(hexes: string[]): number[][] {
  return hexes.map((a, i) =>
    hexes.map((b, j) => (i === j ? Infinity : closestPair([a, b]).deltaE)),
  );
}
