/** Pagination component tokens (--psi-pagination-*) — D196: a number's slot;
 * D200: the same at a size of its own, and the text beside the buttons.
 * Its buttons are Button's and IconButton's default row; these keep a slot
 * square beside it, 32 with its insets and 24 in compact density. */
export const paginationVars: Record<string, string> = {
  "slot-min": "var(--psi-space-24)",
  // An ellipsis is in the buttons' text style, so its 1ch measures the same digit.
  "ellipsis-font": "var(--psi-text-14-20-medium)",
  "32-slot-min": "var(--psi-space-24)",
  "32-ellipsis-font": "var(--psi-control-32-font)",
  "40-slot-min": "var(--psi-space-32)",
  "40-ellipsis-font": "var(--psi-control-40-font)",
  // The range and the field's label.
  "text-fg": "var(--psi-fg-secondary)",
  "text-font": "var(--psi-text-14-20-regular)",
  "32-text-font": "var(--psi-text-14-20-regular)",
  "40-text-font": "var(--psi-text-14-20-regular)",
  // What the page field holds beside its digits: Input's insets and border.
  "field-room": "var(--psi-space-32)",
};
