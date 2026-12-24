/** Pagination component tokens (--psi-pagination-*) — D196: a number's slot.
 * Its buttons are Button's and IconButton's default row; these keep a slot
 * square beside it, 32 with its insets and 24 in compact density. */
export const paginationVars: Record<string, string> = {
  "slot-min": "var(--psi-space-24)",
  // An ellipsis is in the buttons' text style, so its 1ch measures the same digit.
  "ellipsis-font": "var(--psi-text-14-20-medium)",
};
