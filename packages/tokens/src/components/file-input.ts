import { inputVars } from "./input.js";

const shared = Object.fromEntries(Object.entries(inputVars).filter(([key]) => key !== "placeholder"));

/** FileInput component tokens (--psi-file-input-*) — D158. Input's keys with
 * the same values, so a file field reads as the same control family, plus the
 * filled segment that holds the choose text. The segment takes the neutral
 * Button's pair, gated at 4.5. `empty-fg` is fg-secondary, as every
 * placeholder is since D175: "No file chosen" is text the user reads, and WCAG
 * 1.4.3 asks 4.5:1 of it. */
export const fileInputVars: Record<string, string> = {
  ...shared,
  "empty-fg": "var(--psi-fg-secondary)",
  "segment-bg": "var(--psi-fill-neutral3)",
  "segment-fg": "var(--psi-fg-primary)",
  "segment-border": "var(--psi-border-neutral)",
};
