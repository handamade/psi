/** Split component tokens (--psi-split-*) — D171.
 *
 * handle-size is the hit area between the panes, 8px. The line inside it is
 * --psi-border-width wide and binds --psi-border-control: the line alone
 * identifies the handle as a control, so it takes the border gated at 3:1 on
 * bgPrimary and bgSecondary (WCAG 1.4.11), not the decorative border-neutral.
 * line-active is the accent fill, shown on hover, while dragging and on focus.
 * No contrast pair added: border-control is already gated and fill-accent is
 * gated as a fill. */
export const splitVars: Record<string, string> = {
  "handle-size": "var(--psi-space-8)",
  "line-width": "var(--psi-border-width)",
  line: "var(--psi-border-control)",
  "line-active": "var(--psi-fill-accent)",
  "focus-ring": "var(--psi-border-focus)",
};
