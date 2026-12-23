/** Card component tokens (--psi-card-*). Layout shell, not a link (WS5). */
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
};
