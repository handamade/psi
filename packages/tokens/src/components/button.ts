/** Button component variants */
export const BUTTON_VARIANTS = [
  "accent",
  "accent-subtle",
  "neutral",
  "neutral-subtle",
  "ghost",
  "danger",
  "danger-subtle",
  "outline",
] as const;

export type ButtonVariant = (typeof BUTTON_VARIANTS)[number];

/** Button component tokens (--psi-button-*). Values may reference semantic
 * tokens and the component's own tokens; hover/active derive from the
 * component's own bg so one override retunes all states (principle 3). */
export const buttonVars: Record<string, string> = {
  "accent-bg": "var(--psi-fill-accent)",
  "accent-bg-hover": "oklch(from var(--psi-button-accent-bg) calc(l - 0.04) c h)",
  "accent-bg-active": "oklch(from var(--psi-button-accent-bg) calc(l - 0.08) c h)",
  "accent-fg": "var(--psi-fg-on-accent)",

  "accent-subtle-bg": "var(--psi-fill-tint-accent)",
  "accent-subtle-bg-hover": "oklch(from var(--psi-button-accent-subtle-bg) l c h / 0.18)",
  "accent-subtle-bg-active": "oklch(from var(--psi-button-accent-subtle-bg) l c h / 0.24)",
  // D200: the ink a subtle accent Tag has (D197). --psi-fg-accent was 4.47 on
  // the tint in a selected table row, and 4.45 on the hover tint on the page.
  "accent-subtle-fg": "var(--psi-fg-accent-on-tint)",
  // D207: a stronger tint asks for a stronger label. On a selected row the label
  // above read 4.27 hovered and 3.88 pressed. The least that clears 4.5 in every
  // theme, in steps of 5%.
  "accent-subtle-fg-hover": "color-mix(in oklab, var(--psi-button-accent-subtle-fg) 85%, var(--psi-fg-primary))",
  "accent-subtle-fg-active": "color-mix(in oklab, var(--psi-button-accent-subtle-fg) 70%, var(--psi-fg-primary))",

  "neutral-bg": "var(--psi-fill-neutral3)",
  "neutral-bg-hover": "oklch(from var(--psi-button-neutral-bg) calc(l - 0.04) c h)",
  "neutral-bg-active": "oklch(from var(--psi-button-neutral-bg) calc(l - 0.08) c h)",
  "neutral-fg": "var(--psi-fg-primary)",

  "neutral-subtle-bg": "var(--psi-fill-neutral1)",
  "neutral-subtle-bg-hover": "oklch(from var(--psi-button-neutral-subtle-bg) calc(l - 0.04) c h)",
  "neutral-subtle-bg-active": "oklch(from var(--psi-button-neutral-subtle-bg) calc(l - 0.08) c h)",
  "neutral-subtle-fg": "var(--psi-fg-primary)",

  "ghost-bg": "var(--psi-transparent)",
  "ghost-bg-hover": "var(--psi-fill-neutral3)",
  "ghost-bg-active": "var(--psi-fill-neutral4)",
  "ghost-fg": "var(--psi-fg-primary)",

  "danger-bg": "var(--psi-fill-danger)",
  "danger-bg-hover": "oklch(from var(--psi-button-danger-bg) calc(l - 0.04) c h)",
  "danger-bg-active": "oklch(from var(--psi-button-danger-bg) calc(l - 0.08) c h)",
  "danger-fg": "var(--psi-fg-static-white)",

  "danger-subtle-bg": "var(--psi-fill-tint-danger)",
  "danger-subtle-bg-hover": "oklch(from var(--psi-button-danger-subtle-bg) l c h / 0.18)",
  "danger-subtle-bg-active": "oklch(from var(--psi-button-danger-subtle-bg) l c h / 0.24)",
  "danger-subtle-fg": "var(--psi-fg-danger)",
  // D207: as accent-subtle above. This label read 4.09 hovered and 3.63 pressed
  // on a selected row, 3.44 and 3.15 in a generated theme. It starts lower than
  // the accent one, so it takes more to clear 4.5 in every theme.
  "danger-subtle-fg-hover": "color-mix(in oklab, var(--psi-button-danger-subtle-fg) 70%, var(--psi-fg-primary))",
  "danger-subtle-fg-active": "color-mix(in oklab, var(--psi-button-danger-subtle-fg) 55%, var(--psi-fg-primary))",

  "outline-bg": "var(--psi-transparent)",
  "outline-bg-hover": "var(--psi-fill-accent)",
  "outline-bg-active": "oklch(from var(--psi-fill-accent) calc(l - 0.04) c h)",
  "outline-fg": "var(--psi-fg-primary)",
  // Hover fills accent; label follows the accent variant's binding (fgOnAccent,
  // D37) — the literal "canvas label" fails AA in default light/dark.
  "outline-fg-hover": "var(--psi-button-accent-fg)",
  "outline-border": "var(--psi-border-strong)",

  "focus-ring": "var(--psi-border-focus)",

  // ── Shape (D56) — size-invariant; IconButton binds this too ──
  radius: "var(--psi-control-radius)",

  // ── Size ramp (D54) — label ramp; IconButton binds -height for both axes ──
  "24-height": "var(--psi-control-24-height)",
  "32-height": "var(--psi-control-32-height)",
  "40-height": "var(--psi-control-40-height)",
  "48-height": "var(--psi-control-48-height)",

  "24-padding-inline": "var(--psi-control-24-padding-inline)",
  "32-padding-inline": "var(--psi-control-32-padding-inline)",
  "40-padding-inline": "var(--psi-control-40-padding-inline)",
  "48-padding-inline": "var(--psi-control-48-padding-inline)",

  "24-padding-inline-icon": "var(--psi-control-24-padding-inline-icon)",
  "32-padding-inline-icon": "var(--psi-control-32-padding-inline-icon)",
  "40-padding-inline-icon": "var(--psi-control-40-padding-inline-icon)",
  "48-padding-inline-icon": "var(--psi-control-48-padding-inline-icon)",

  "24-gap": "var(--psi-control-24-gap)",
  "32-gap": "var(--psi-control-32-gap)",
  "40-gap": "var(--psi-control-40-gap)",
  "48-gap": "var(--psi-control-48-gap)",

  "24-font": "var(--psi-control-24-font)",
  "32-font": "var(--psi-control-32-font)",
  "40-font": "var(--psi-control-40-font)",
  "48-font": "var(--psi-control-48-font)",

  // ── Icon size (D97) — a direct svg child, half the height: 12/16/20/24.
  // Derived, not restated, so a height retuned at the root moves the icon.
  // The calc() resolves where it is declared: a retune on a narrower scope
  // must set the icon size there too. IconButton does not bind it.
  "24-icon-size": "calc(var(--psi-button-24-height) / 2)",
  "32-icon-size": "calc(var(--psi-button-32-height) / 2)",
  "40-icon-size": "calc(var(--psi-button-40-height) / 2)",
  "48-icon-size": "calc(var(--psi-button-48-height) / 2)",

  // ── Label cap (D98) — off by default. A consumer sets it on its own class;
  // it caps a label wrapped in a direct <span> and ends it in an ellipsis.
  // Size-invariant: the surrounding layout sets the cap, not the button.
  "label-max-width": "none",
};
