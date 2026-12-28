/** Price component tokens (--psi-price-*), D223. Each size has two text styles,
 * the large digits' (`pip-font`, whose size names the row) and the others'.
 * `default-*` is written out, not aliased by withDefaultSize: compact density
 * derives 18 and 12 from it, which is the 18 row. */
export const priceVars: Record<string, string> = {
  "18-font": "var(--psi-text-12-16-regular)",
  "18-pip-font": "var(--psi-text-18-28-medium)",
  "24-font": "var(--psi-text-14-20-regular)",
  "24-pip-font": "var(--psi-text-24-32-medium)",
  "30-font": "var(--psi-text-16-24-regular)",
  "30-pip-font": "var(--psi-text-30-36-bold)",
  "default-font": "var(--psi-text-14-20-regular)",
  "default-pip-font": "var(--psi-text-24-32-medium)",
  "up-fg": "var(--psi-fg-up)",
  "down-fg": "var(--psi-fg-down)",
  "stale-fg": "var(--psi-fg-secondary)",
  // D239: the two large digits: under `pipColor="text"`, and by default in a buy
  // and a sell button. src/emit/css.ts gives the last two the label's colour in a
  // theme that sets that label.
  "pip-fg": "var(--psi-fg-primary)",
  "buy-pip-fg": "var(--psi-fg-primary)",
  "sell-pip-fg": "var(--psi-fg-primary)",
};
