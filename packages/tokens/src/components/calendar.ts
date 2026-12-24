/** Calendar component tokens (--psi-calendar-*) — D203. The grid alone, and in
 * the panel of DatePicker and DateRangePicker; their field is Input's, tokens
 * included. Every pair of text and fill is one the contrast gate holds:
 * src/component-text.ts names the surfaces. */
export const calendarVars: Record<string, string> = {
  // A day's height, and its width down to 28px. Compact density gives 24, the
  // least a target may be.
  "day-size": "var(--psi-size-32)",
  "day-radius": "var(--psi-control-radius)",
  "day-fg": "var(--psi-fg-primary)",
  "day-fg-disabled": "var(--psi-fg-tertiary)",
  "day-bg-hover": "var(--psi-fill-neutral3)",
  "day-fg-selected": "var(--psi-fg-on-accent)",
  "day-bg-selected": "var(--psi-fill-accent)",
  // The days between the two ends of a range.
  "day-bg-range": "var(--psi-fill-tint-accent)",
  "today-border": "var(--psi-border-control)",
  "focus-ring": "var(--psi-border-focus)",
  font: "var(--psi-text-14-20-regular)",
  "title-fg": "var(--psi-fg-primary)",
  "title-font": "var(--psi-text-14-20-medium)",
  "weekday-fg": "var(--psi-fg-secondary)",
  "weekday-font": "var(--psi-text-12-16-regular)",
  // The dot under a marked day, and the line that says what it is.
  "mark-fg": "var(--psi-fg-accent)",
  "note-fg": "var(--psi-fg-secondary)",
  "note-font": "var(--psi-text-12-16-regular)",
  gap: "var(--psi-space-8)",
};
