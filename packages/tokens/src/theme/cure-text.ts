import { tokenLiteral } from "../generate/serialize.js";
import type { ThemeCure } from "./warnings.js";

/** A cure as an instruction: which entry of the theme to set, and to what. The
 * scopes are left out: an override inherits its token's (D46). */
export function describeCure(cure: ThemeCure): string {
  return [
    ...Object.entries(cure.overrides ?? {}).map(([name, def]) => `set overrides.${name} to ${tokenLiteral({ ...def, scopes: undefined })}`),
    ...Object.entries(cure.componentOverrides ?? {}).map(([name, value]) => `set componentOverrides[${JSON.stringify(name)}] to ${JSON.stringify(value)}`),
  ].join(" and ");
}
