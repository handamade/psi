import { sizeScale } from "../scales/sizes.js";
import { spacingScale } from "../scales/spacing.js";
import { comboName, typographyCombos } from "../scales/typography.js";

/** D174 — compact density. A sized component's default size is a row of its
 * own, `default-*`, aliasing the size it defaults to today; compact density
 * points those aliases at the 24 row. Compact values are derived, not chosen:
 * see compactVars() below. */

/** For every `<size>-<rest>` key of a component, a `default-<rest>` key that
 * aliases it. */
export function withDefaultSize(
  component: string,
  vars: Record<string, string>,
  size: 24 | 32 | 40,
): Record<string, string> {
  const prefix = `${size}-`;
  const aliases = Object.fromEntries(
    Object.keys(vars)
      .filter((key) => key.startsWith(prefix))
      .map((key) => [`default-${key.slice(prefix.length)}`, `var(--psi-${component}-${key})`]),
  );
  return { ...vars, ...aliases };
}

/** The spacing scale's steps. */
export const SPACE_SCALE = spacingScale;
/** Compact is the 24 row of a 32 default: every non-ramp value scales by this. */
export const COMPACT_RATIO = 24 / 32;

/** The nearest step of `scale`, ties rounding down. */
export function snap(n: number, scale: readonly number[]): number {
  let best = scale[0];
  for (const step of scale) {
    if (Math.abs(step - n) < Math.abs(best - n)) best = step;
  }
  return best;
}

const RAMP = /^var\(--psi-([a-z0-9-]+?)-(32|40|48)-([a-z0-9-]+)\)$/;
/** StatusTag's rows are 24 and 20 (D196): it is not a control, and 20 is a 24px table row's. */
const STATUS_TAG = /^var\(--psi-status-tag-24-([a-z0-9-]+)\)$/;
const SCALE = /^var\(--psi-(space|size)-(\d+)\)$/;
const PX = /^(\d+)px$/;
const REM = /^(\d+(?:\.\d+)?)rem$/;
const TEXT = /^var\(--psi-text-((?:[a-z]+-)?)(\d+)-\d+-([a-z]+)\)$/;

/** Rule 3 (D196): a text style's size x 0.75, on the sizes its face has. The
 * smallest is 12, so nothing lands under it. */
function deriveText(value: string, face: string, size: number, weight: string): string {
  const role = face === "" ? "sans" : face.slice(0, -1);
  const styles = typographyCombos.filter((c) => (c.role ?? "sans") === role);
  const next = snap(size * COMPACT_RATIO, [...new Set(styles.map((c) => c.fontSize))].sort((a, b) => a - b));
  // Two line heights at one size (16-20, 16-24): the later is the size's own.
  const style = styles.filter((c) => c.fontSize === next && c.weight === weight).at(-1);
  if (!style) throw new Error(`D196: no ${weight} text style at ${next} for ${value}`);
  return `var(--psi-text-${comboName(style)})`;
}

/** Rule 1, else rule 2 (spec D174 §4); a text style by rule 3 (D196). Throws on any other value. */
export function deriveCompact(value: string): string {
  // First: the 32 of text-24-32 is a line height, not a row.
  const text = TEXT.exec(value);
  if (text) return deriveText(value, text[1], Number(text[2]), text[3]);
  const ramp = RAMP.exec(value);
  if (ramp) return `var(--psi-${ramp[1]}-24-${ramp[3]})`;
  const statusTag = STATUS_TAG.exec(value);
  if (statusTag) return `var(--psi-status-tag-20-${statusTag[1]})`;
  const scaled = SCALE.exec(value);
  if (scaled) {
    const scale = scaled[1] === "space" ? SPACE_SCALE : sizeScale;
    return `var(--psi-${scaled[1]}-${snap(Number(scaled[2]) * COMPACT_RATIO, scale)})`;
  }
  const px = PX.exec(value);
  if (px) return `${snap(Number(px[1]) * COMPACT_RATIO, SPACE_SCALE)}px`;
  // D225: a height in rem (NavBar's) stays in rem, for larger browser text.
  const rem = REM.exec(value);
  if (rem && Number(rem[1]) * 16 <= SPACE_SCALE[SPACE_SCALE.length - 1]) {
    return `${snap(Number(rem[1]) * 16 * COMPACT_RATIO, SPACE_SCALE) / 16}rem`;
  }
  throw new Error(`D174: no compact rule for ${value}`);
}

/** The other tokens compact reaches: a container's spacing by rule 2, a title,
 * a figure or the text of a control by rule 3, field-label-font by rule 1.
 * Reading text is never here: it stays 14/20. */
export const COMPACT_TOKENS = [
  "field-label-font",
  "field-gap",
  "field-column-gap",
  "nav-tree-item-height",
  "nav-tree-icon-gap",
  "app-shell-main-padding-inline",
  "app-shell-main-padding-block",
  "app-shell-sidebar-padding",
  "card-gap",
  "surface-padding",
  // D196
  "field-stack-gap",
  "grid-gap",
  "pagination-slot-min",
  "pagination-ellipsis-font",
  "pagination-text-font",
  "nav-tree-item-padding-inline",
  "tag-padding-inline",
  "combobox-option-font",
  "combobox-option-padding-block",
  "combobox-option-padding-inline",
  "combobox-option-gap",
  "menu-font",
  "menu-item-padding-block",
  "menu-item-padding-inline",
  "menu-tick-gap",
  "dialog-padding",
  "dialog-gap",
  "dialog-header-gap",
  "dialog-heading-gap",
  "dialog-footer-gap",
  "dialog-title-font",
  "banner-padding-block",
  "banner-padding-inline",
  "banner-gap",
  "inline-alert-padding-block",
  "inline-alert-padding-inline",
  "inline-alert-gap",
  "toast-padding-block",
  "toast-padding-inline",
  "toast-gap",
  "chart-title-font",
  "chart-gap",
  "chart-legend-gap",
  "chart-key-gap",
  "chart-empty-padding",
  "chart-stat-font",
  "chart-stat-gap",
  "chart-axis-width",
  "chart-axis-height",
  "chart-tick-gap",
  "chart-tick-offset",
  "chart-plot-padding",
  "chart-plot-end",
  "chart-table-row-height",
  "chart-table-cell-padding-x",
  "chart-table-cell-padding-y",
  "chart-table-font",
  "chart-table-header-font",
  // D198
  "popover-padding",
  "popover-font",
  // D199
  "textarea-font",
  "textarea-padding-inline",
  "textarea-padding-block",
  // D203
  "calendar-day-size",
  "calendar-font",
  "calendar-title-font",
  "calendar-gap",
  // D204
  "breadcrumb-font",
  "breadcrumb-gap",
  // D223
  "button-caption-padding-block",
  // D225
  "navbar-height",
  "tabs-panel-gap",
] as const;

/** Tokens a theme's own value keeps under compact (D225). A theme that states
 * the bar's height means that bar; everywhere else compact's value wins. */
export const THEME_WINS: ReadonlySet<string> = new Set(["navbar-height"]);

/** Values stated, not derived, each pinned by a test: a label's height is the
 * line height of its compact font (text-12-16); Tag's is StatusTag's small row
 * (D196), where rule 2 would give 16, its text's own line. */
export const COMPACT_FIXED: Record<string, string> = {
  "field-label-height": "16px",
  "tag-height": "20px",
};

/** Every token compact changes, by full name, with its compact and default
 * value. Every `default-*` alias is included by rule 1. Every token that
 * references one of those, directly or through another such token, is
 * included too, with its own value both ways: a custom property resolves
 * where it is declared, so it must be declared again on the element that
 * carries the attribute to follow the changed token. */
export function compactVars(
  registry: Record<string, Record<string, string>>,
): Record<string, { compact: string; default: string }> {
  const flat = new Map<string, string>();
  for (const [component, vars] of Object.entries(registry)) {
    for (const [key, value] of Object.entries(vars)) flat.set(`${component}-${key}`, value);
  }
  const out: Record<string, { compact: string; default: string }> = {};
  const add = (short: string, compact: (v: string) => string) => {
    const value = flat.get(short);
    if (value === undefined) throw new Error(`D174: --psi-${short} is not a component token`);
    out[`--psi-${short}`] = { compact: compact(value), default: value };
  };
  for (const short of flat.keys()) if (/^[a-z-]+?-default-/.test(short)) add(short, deriveCompact);
  for (const short of COMPACT_TOKENS) add(short, deriveCompact);
  for (const [short, value] of Object.entries(COMPACT_FIXED)) add(short, () => value);
  const refs = (value: string) => [...value.matchAll(/var\((--psi-[a-z0-9-]+)\)/g)].map((m) => m[1]);
  for (let grew = true; grew; ) {
    grew = false;
    for (const [short, value] of flat) {
      if (`--psi-${short}` in out || !refs(value).some((ref) => ref in out)) continue;
      out[`--psi-${short}`] = { compact: value, default: value };
      grew = true;
    }
  }
  return out;
}
