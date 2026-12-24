/** StatusTag component tokens (--psi-status-tag-*) — D173. Pure indirection
 * onto the semantic layer: a solid status is its fill under the static inks
 * (black on warning, D22), and a subtle one is its tint under fg-*-on-tint, the
 * ink gated at 4.5 over the page, a Panel and every table row.
 *
 * -glyph is the outline of the status shape, the label's ink by default. The
 * mark inside it is a hole in the shape, so it has no token. A lone StatusGlyph
 * takes the subtle -glyph. The outlines are gated at 3:1 (nonTextPairs). */
export const statusTagVars: Record<string, string> = {
  "neutral-bg": "var(--psi-fill-neutral3)",
  "neutral-fg": "var(--psi-fg-primary)",
  "neutral-glyph": "var(--psi-fg-primary)",

  "success-bg": "var(--psi-fill-success)",
  "success-fg": "var(--psi-fg-static-white)",
  "success-glyph": "var(--psi-fg-static-white)",

  "warning-bg": "var(--psi-fill-warning)",
  "warning-fg": "var(--psi-fg-static-black)",
  "warning-glyph": "var(--psi-fg-static-black)",

  "danger-bg": "var(--psi-fill-danger)",
  "danger-fg": "var(--psi-fg-static-white)",
  "danger-glyph": "var(--psi-fg-static-white)",

  "neutral-subtle-bg": "var(--psi-fill-tint-neutral)",
  "neutral-subtle-fg": "var(--psi-fg-secondary)",
  "neutral-subtle-glyph": "var(--psi-fg-secondary)",

  "success-subtle-bg": "var(--psi-fill-tint-success)",
  "success-subtle-fg": "var(--psi-fg-success-on-tint)",
  "success-subtle-glyph": "var(--psi-fg-success-on-tint)",

  "warning-subtle-bg": "var(--psi-fill-tint-warning)",
  "warning-subtle-fg": "var(--psi-fg-warning-on-tint)",
  "warning-subtle-glyph": "var(--psi-fg-warning-on-tint)",

  "danger-subtle-bg": "var(--psi-fill-tint-danger)",
  "danger-subtle-fg": "var(--psi-fg-danger-on-tint)",
  "danger-subtle-glyph": "var(--psi-fg-danger-on-tint)",
};
