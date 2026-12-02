---
"@handamade/psi-react": minor
"@handamade/psi-tokens": minor
---

A form control Psi did not write can take Psi's looks and wiring (D155). The new `.psi-control` utility draws the border, hover, error, focus and disabled looks of an `Input` from the control's own attributes. `.psi-control-input` marks the focusable element inside a box, and `.psi-control-borderless` shows an edge only in error. `useFieldControl({ native: true })` leaves out `aria-labelledby` and `aria-required` for a native control. The focus-ring colour has one rule: `--psi-border-focus` for any element Psi did not write. New guide: Your own controls.
