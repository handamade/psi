// D202: what a component shows when no loaded theme sets a colour that a later
// release added: the colour that part had before. It is reached only when the
// name is set nowhere, by an app whose own theme is out of date and which loads
// none of Psi's. Loaded beside light.css, such a theme takes the light theme's
// value, and no fallback can see that: `psi-theme check` does.
//
// Added when components.css is written, not in the token definitions, so the
// contrast and scope gates go on reading the colour a theme is held to.
//
// A new colour belongs here when it replaces one a component used until then.
export const TOKEN_FALLBACKS: Readonly<Record<string, string>> = {
  // D173, 0.46.0
  "--psi-fg-success-on-tint": "--psi-fg-success",
  "--psi-fg-warning-on-tint": "--psi-fg-warning",
  "--psi-fg-danger-on-tint": "--psi-fg-danger",
  // D197, 0.47.0
  "--psi-fg-accent-on-tint": "--psi-fg-accent",
  "--psi-fill-tint-neutral": "--psi-fill-neutral2",
  // D207, 0.48.0
  "--psi-fill-tint-neutral-strong": "--psi-fill-neutral3",
};

export function withFallbacks(value: string): string {
  return value.replace(/var\((--psi-[a-z0-9-]+)\)/g, (whole, name: string) =>
    name in TOKEN_FALLBACKS ? `var(${name}, var(${TOKEN_FALLBACKS[name]}))` : whole);
}
