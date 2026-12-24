/** Card component tokens (--psi-card-*). A layout shell (WS5); a CardAction in it
 * makes the whole card one link or button (D206). */
export const cardVars: Record<string, string> = {
  border: "var(--psi-border-faint)",
  // D193: edge="dashed". Dashes in borderFaint look like a solid line, so they
  // take the border that is held to 3:1.
  "border-dashed": "var(--psi-border-control)",
  bg: "var(--psi-transparent)",
  gap: "var(--psi-space-16)",
  radius: "var(--psi-radius-8)",
  // D161 — hoverLift's height; a Card at rest is flat.
  "hover-shadow": "var(--psi-shadow-raised)",
  // D206 — a card with a CardAction, under the pointer and pressed.
  "bg-hover": "var(--psi-fill-neutral3)",
  "bg-active": "var(--psi-fill-neutral4)",
  // D206 — selected. Half the accent tint, in every state: a card holds any text
  // and any Tag, and on all of it a success Tag reads 4.31.
  "selected-bg": "oklch(from var(--psi-fill-tint-accent) l c h / calc(alpha * 0.5))",
  "selected-border": "var(--psi-fill-accent)",
  "selected-mark-bg": "var(--psi-fill-accent)",
  "selected-mark-fg": "var(--psi-fg-on-accent)",
  "selected-mark-size": "20px",
  "focus-ring": "var(--psi-border-focus)",
};
