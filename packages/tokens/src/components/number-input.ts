import { textFieldVars } from "./input.js";

/** NumberInput component tokens (--psi-number-input-*) — D178. Input's keys with
 * the same values, so a number field is the same control, plus the unit after
 * the text: secondary, because it never changes, and gated at 4.5 as text the
 * user reads. */
export const numberInputVars: Record<string, string> = {
  ...textFieldVars,
  "unit-fg": "var(--psi-fg-secondary)",
  "unit-gap": "var(--psi-space-4)",
};
