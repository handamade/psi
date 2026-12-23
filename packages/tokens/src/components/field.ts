/** Field component tokens (--psi-field-*). Label/message/error colors alias
 * gated semantic fg tokens; gap is the label→control→message grid gap (D49).
 *
 * label-height (D92) is the label's line box: the line height of
 * --psi-text-14-20-medium, which the label's `font` shorthand sets. A font
 * shorthand exposes no line-height variable to read, and --psi-space-* is
 * scoped to gap/padding/margin, so the height is a standalone 20px literal
 * (the --psi-toolbar-control-width precedent). The label holds it as its
 * min-block-size, and --psi-toolbar-action-offset is derived from it, so a
 * filter row's unlabelled button and its labelled controls read one source.
 * Change it together with the label's font. --psi-toolbar-action-offset
 * resolves from this token and `gap` at the theme root: overriding either on
 * a narrower scope inside a Toolbar align="start" row also needs
 * --psi-toolbar-action-offset set on that same scope, or the row's button
 *
 * D115: label-align, label-max-width and column-gap lay out a label beside
 * its control (Field labelPosition="start", and FieldStack). label-align is
 * the label's text-align (a theme sets `end` to put each label against its
 * control); label-max-width caps a FieldStack's label column, a standalone
 * literal like label-height; column-gap separates the label from its
 * control. None is a colour, so none enters the contrast gates.
 *
 * D125: stack-max-width caps a FieldStack's inline size, so a stacked form in
 * a page's main column is not as wide as the page. A standalone literal like
 * label-max-width; not a colour, so it enters no contrast gate. A theme
 * retunes it in componentOverrides; a caller sets it on a scope, `none`
 * included, to lift the cap for one form. */
export const fieldVars: Record<string, string> = {
  "label-fg": "var(--psi-fg-secondary)",
  // D175: was fg-tertiary, 2.84:1 on the page in light. The component text gate
  // holds it to 4.5 on the page and the raised surface.
  "message-fg": "var(--psi-fg-secondary)",
  "error-fg": "var(--psi-fg-danger)",
  "marker-fg": "var(--psi-fg-danger)",
  // D84: the word a required label shows instead of the asterisk. The label's
  // own colour — gated at 4.5 on every surface — not marker-fg, which would
  // make every required label read as an error, and not fg-tertiary, which is
  // for decorative marks and gated nowhere.
  "required-text-fg": "var(--psi-fg-secondary)",
  gap: "var(--psi-space-6)",
  "label-height": "20px",
  "label-font": "var(--psi-control-32-font)",
  "label-align": "start",
  "label-max-width": "240px",
  "column-gap": "var(--psi-space-12)",
  "stack-max-width": "640px",
  // FieldStack without a `gap`; 16 under compact density (D196).
  "stack-gap": "var(--psi-space-24)",
  // D175: controlWidth="toolbar". An alias, because Field's CSS reads its own
  // tokens only; a theme that retunes the Toolbar's width retunes it too.
  "control-width-toolbar": "var(--psi-toolbar-control-width)",
};
