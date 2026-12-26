// D219: component tokens that split off an older one, and the token each one
// follows until something sets it.
//
// A custom property's default is worked out where it is declared, at the theme.
// So `item-fg-parent: var(--psi-nav-tree-item-fg-current)` there is the theme's
// colour, and an app that sets `item-fg-current` on the tree itself no longer
// reaches what it reached before the split. components.css therefore declares
// these as `initial`, and the part reads the older token where the new one has
// no value: `var(--psi-<new>, var(--psi-<older>))`. `initial` and not nothing,
// so that a theme inside another does not take the outer one's value.
//
// The registry keeps `var(--psi-<older>)` as the token's value: it is what the
// token means, and what the gates and the docs read.
//
// A new token belongs here when a part painted with the older one until then.
// split-tokens.test.ts asks about each new colour, and holds the parts to the
// fallback.
export const SPLIT_TOKENS: Readonly<Record<string, string>> = {
  // D189, 0.47.0
  "--psi-nav-tree-item-fg-parent": "--psi-nav-tree-item-fg-current",
  "--psi-nav-tree-item-bg-current-hover": "--psi-nav-tree-item-bg-current",
};

/** A value that names a split token, with the older one after it: the name
 * alone has no value until a theme or an app sets it. One the same theme sets,
 * in `overrides`, stays as written: it has a value, and an older token that
 * follows it would be named in its own fallback, which CSS drops as a cycle. */
export const withOlderToken = (value: string, overrides: Readonly<Record<string, string>> = {}): string =>
  value.replace(/var\((--psi-[a-z0-9-]+)\)/g, (whole, name: string) => {
    const set = overrides[name.slice("--psi-".length)];
    return name in SPLIT_TOKENS && (set === undefined || set.trim() === "initial") ? `var(${name}, var(${SPLIT_TOKENS[name]}))` : whole;
  });
