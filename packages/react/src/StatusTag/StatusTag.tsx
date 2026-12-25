import type { HTMLAttributes, ReactNode, Ref } from "react";
import { useStruckWord } from "../PsiProvider/words.js";
import styles from "./status-tag.module.css";
import { StatusGlyph } from "./StatusGlyph.js";
import type { StatusVariant } from "../Toast/status.js";

export interface StatusTagProps extends HTMLAttributes<HTMLSpanElement> {
  /** The status word, such as "Passed". Name the status in words: the colour
   * and the shape only repeat it. */
  children?: ReactNode;
  /** What the status means: `success` passed, `warning` needs attention,
   * `danger` failed, contradictory or blocking, `neutral` no result yet.
   * There is no `accent`, because it is not a status: use `Tag`. */
  status: StatusVariant;
  /** Tinted, for tables and lists. `false` is the solid fill, for one
   * prominent status. @default true */
  subtle?: boolean;
  /** Height in px. Without it, 24, or 20 under data-psi-density="compact".
   * Changed in 0.47.0: it was 24 there too; drop a `size={20}` passed for
   * compact, or pass `size={24}` to keep 24 (D196). @default 24 */
  size?: 20 | 24;
  /** Draw the status's shape before the word. @default true */
  glyph?: boolean;
  /** A visually hidden word before the label. Off by default, because the
   * visible word already names the status; set one when it does not, such as
   * "Failed:" before "3 of 12". @default null */
  statusLabel?: string | null;
  /** The status is no longer current: strikes the label with `.psi-struck`
   * and puts a visually hidden word before it, because a line is not
   * announced. Keeps the status's colours. @default false */
  struck?: boolean;
  /** The hidden word a struck tag starts with. A string replaces it (a
   * translation, or a closer word such as "Withdrawn:"); null drops it, when
   * the text around the tag already says so. @default "No longer current:" */
  struckLabel?: string | null;
  /** Forwarded ref to the `<span>`. */
  ref?: Ref<HTMLSpanElement>;
}

/** The status of a thing, by word, shape and colour (D173): a check result, a
 * review state, a health. The word carries the meaning, the shape repeats it
 * without colour. Its label passes AA on every table row: at rest, hovered and
 * selected. For a category or a plain label use `Tag`; for something the
 * reader must act on, `Banner` or `InlineAlert`. The element carries
 * `data-psi-status-tag`, `data-status`, and `data-subtle` / `data-struck` /
 * `data-glyph` when set, the stable hooks for tests and selectors; class names
 * are private.
 *
 * Changed in 0.47.0: a subtle `neutral` tag's background is
 * `--psi-fill-tint-neutral`, not `--psi-fill-neutral2`, so it shows on the page
 * and on every table row.
 *
 * Changed in 0.49.0: a flex column or a grid no longer stretches it: it is as wide
 * as its label, as in a block. If you relied on that, set `inline-size: 100%` on
 * it (D212). */
export function StatusTag({
  status,
  subtle = true,
  size,
  glyph = true,
  statusLabel = null,
  struck = false,
  struckLabel,
  className,
  children,
  ref,
  ...rest
}: StatusTagProps) {
  const struckWord = useStruckWord(struckLabel);
  const cls = [styles.tag, styles[size === undefined ? "sizeDefault" : `size${size}`], styles[subtle ? `${status}Subtle` : status], className]
    .filter(Boolean)
    .join(" ");
  return (
    <span
      ref={ref}
      className={cls}
      {...rest}
      data-psi-status-tag=""
      data-status={status}
      data-subtle={subtle ? "" : undefined}
      data-struck={struck ? "" : undefined}
      data-glyph={glyph ? "" : undefined}
    >
      {glyph && <StatusGlyph status={status} size={size === 20 ? 10 : 12} />}
      {struck && struckWord != null && <span className="psi-sr-only">{struckWord}</span>}
      {statusLabel != null && <span className="psi-sr-only">{statusLabel}</span>}
      <span className={[styles.label, struck && "psi-struck"].filter(Boolean).join(" ")}>{children}</span>
    </span>
  );
}
