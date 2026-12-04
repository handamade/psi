/** Elevation levels (--psi-shadow-raised|overlay|modal), D161. A family of
 * its own so the levels are declared where component tokens are: they name
 * theme colours, so D139 declares them again on every [data-psi-theme]
 * element and a sub-theme gets its own shadow colours. */
import { elevationLevels, shadowCSS } from "../scales/elevation.js";

export const shadowVars: Record<string, string> = Object.fromEntries(
  Object.entries(elevationLevels).map(([level, layers]) => [level, shadowCSS(layers)]),
);
