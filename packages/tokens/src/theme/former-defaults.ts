// D215: the formulas a release replaced, so that `psi-theme check` can tell a
// theme file that still has one.

export interface FormerDefaults {
  /** The release that replaced them. */
  release: string;
  /** What each base theme wrote until then, as in the CSS. `*` stands for the
   * palette colour, whose name is each theme's own. */
  light: Readonly<Record<string, string>>;
  dark: Readonly<Record<string, string>>;
}

/** Oldest first. **Only ever add to the end:** a built theme says how many
 * entries its build knew (`--_psi-defaults`), so a place in this list is
 * a promise. `former-defaults.test.ts` fails when a formula changes and its old
 * value is not here. */
export const formerDefaults: readonly FormerDefaults[] = [
  {
    release: "0.47.0",
    light: { "--psi-fg-secondary": "oklch(from var(--psi-fg-primary) l c h / 0.7)" },
    dark: {
      "--psi-bg-primary": "oklch(from var(--psi-palette-*) 0.15 0.01 h)",
      "--psi-bg-secondary": "oklch(from var(--psi-palette-*) 0.2 0.015 h)",
      "--psi-fill-neutral1": "oklch(from var(--psi-palette-*) 0.18 0.012 h)",
      "--psi-fill-neutral2": "oklch(from var(--psi-palette-*) 0.2 0.015 h)",
      "--psi-fill-neutral3": "oklch(from var(--psi-palette-*) 0.23 0.018 h)",
      "--psi-fill-neutral4": "oklch(from var(--psi-palette-*) 0.26 0.02 h)",
      "--psi-fill-neutral5": "oklch(from var(--psi-palette-*) 0.29 0.022 h)",
      "--psi-fill-neutral6": "oklch(from var(--psi-palette-*) 0.32 0.025 h)",
    },
  },
];

/** Written into every theme file Psi builds (not into the CSS the MCP server
 * prints, whose values are worked out and match nothing above): how many of the entries above its build
 * knew. What still stands from one of those is the definition's own choice. */
export const DEFAULTS_MARK = "--_psi-defaults";
