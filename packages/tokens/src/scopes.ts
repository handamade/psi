// D46 — token scope vocabulary. Scope entries on a token are either a
// property-group name (key of PROPERTY_GROUPS) or a concrete CSS property
// listed in one of the groups. The -bg/-fg/-border suffix convention on
// component-token keys is normative: SUFFIX_GROUPS is the shipped map.

// ── Property groups ──────────────────────────────────────────────────

export const PROPERTY_GROUPS: Record<string, readonly string[]> = {
  // background-image (D81): a glyph drawn with CSS gradients — the Select
  // chevron, which a strict CSP forbids as a data: SVG — is foreground ink,
  // the same role fill/stroke play on an SVG glyph.
  text: ["color", "fill", "stroke", "caret-color", "text-decoration-color", "background-image"],
  surface: ["background", "background-color", "accent-color"],
  border: [
    "border", "border-color", "border-top-color", "border-right-color",
    "border-bottom-color", "border-left-color", "outline", "outline-color",
    "box-shadow",
    "border-top", "border-right", "border-bottom", "border-left",
    "border-inline", "border-block",
    // Logical longhands. The group already carried every physical longhand and
    // both logical shorthands, so their absence was an omission rather than a
    // rule: a vertical Tabs list binding --psi-tabs-list-border to
    // border-inline-start is exactly the case the group exists to allow, and
    // the logical form is the one that survives RTL. Found by the D46 gate
    // itself during D67.
    "border-inline-start", "border-inline-end",
    "border-block-start", "border-block-end",
  ],
  // D161 — the three shadow colours bind box-shadow only, through the levels.
  shadow: ["box-shadow"],
  gap: [
    "gap", "row-gap", "column-gap",
    "padding", "padding-top", "padding-right", "padding-bottom", "padding-left",
    "padding-inline", "padding-block",
    "padding-inline-start", "padding-inline-end", "padding-block-start", "padding-block-end",
    "margin", "margin-top", "margin-right", "margin-bottom", "margin-left",
    "margin-inline", "margin-block",
    "margin-inline-start", "margin-inline-end", "margin-block-start", "margin-block-end",
    "inset", "top", "right", "bottom", "left",
    // Logical insets (D138), for the reason the border group carries its
    // logical longhands: the physical ones were here, and a logical inset is
    // the one that mirrors in RTL. The NavTree guide line is placed by them.
    "inset-block", "inset-inline",
    "inset-block-start", "inset-block-end", "inset-inline-start", "inset-inline-end",
    "scroll-margin", "scroll-padding", "translate",
    // edge-distance uses: icon offsets (background-position) and viewport-inset sizing (max-width in calc) are gap-family intent
    "background-position", "max-width",
  ],
};

// ── Normative suffix groups ──────────────────────────────────────────

// Normative component-token suffix → property group (D46).
export const SUFFIX_GROUPS: Record<string, string> = {
  fg: "text",
  bg: "surface",
  border: "border",
};

// ── Scale scopes ─────────────────────────────────────────────────────

// Scale-family scopes (D46 "gaps" family). Families not listed are unscoped.
export const SCALE_SCOPES: Record<string, readonly string[]> = {
  space: ["gap"],
};

// ── Internal lookup ──────────────────────────────────────────────────

const KNOWN_PROPERTIES = new Set(Object.values(PROPERTY_GROUPS).flat());

// ── Query functions ─────────────────────────────────────────────────

export function isKnownScopeEntry(entry: string): boolean {
  return entry in PROPERTY_GROUPS || KNOWN_PROPERTIES.has(entry);
}

// Expand scope entries (group names or property names) to a deduped
// property list. Throws on unknown entries (D48 posture).
export function expandScopes(scopes: readonly string[]): readonly string[] {
  const out = new Set<string>();
  for (const entry of scopes) {
    if (entry in PROPERTY_GROUPS) {
      for (const p of PROPERTY_GROUPS[entry]) out.add(p);
    } else if (KNOWN_PROPERTIES.has(entry)) {
      out.add(entry);
    } else {
      throw new Error(`unknown scope entry "${entry}" — not a known CSS property or declared group`);
    }
  }
  return [...out];
}

// Property group a component-token key declares via its last bg/fg/border
// segment ("accent-bg-hover" → surface). Undefined for unsuffixed keys
// ("focus-ring", "radius", "backdrop") — those are not scope-checked.
export function keyGroup(key: string): string | undefined {
  const segments = key.split("-");
  for (let i = segments.length - 1; i >= 0; i--) {
    const group = SUFFIX_GROUPS[segments[i]];
    if (group) return group;
  }
  return undefined;
}
