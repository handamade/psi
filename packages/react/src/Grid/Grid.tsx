import type { CSSProperties, HTMLAttributes, ReactNode, Ref } from "react";
import styles from "./grid.module.css";

type Gap = 4 | 8 | 12 | 16 | 24 | 32;

export interface GridProps extends HTMLAttributes<HTMLElement> {
  /** The boxes. With `as="ul"` or `"ol"`, each one in an `<li>`. */
  children?: ReactNode;
  /** The least a column is wide, in px. As many columns as fit share the
   * width; a grid narrower than this has one column, as wide as the grid.
   * @default 240 */
  minColumnWidth?: number;
  /** Space between columns and between rows in px, from the space scale.
   * Without it, 16, or 12 under data-psi-density="compact" (D196). @default 16 */
  gap?: Gap;
  /** What happens when there are fewer items than columns. By default the
   * items keep the column width and the end of the row stays empty, so a
   * filter that leaves one card does not widen it. With `stretch` they share
   * the whole row, as two columns of text should. @default false */
  stretch?: boolean;
  /** Root element. `ul` and `ol` make the grid a list, `ol` when the order
   * matters; no markers are drawn. @default "div" */
  as?: "div" | "ul" | "ol";
  /** Forwarded ref to the root element. */
  ref?: Ref<HTMLElement>;
}

const gapClass: Record<Gap, string> = {
  4: styles.gap4, 8: styles.gap8, 12: styles.gap12, 16: styles.gap16, 24: styles.gap24, 32: styles.gap32,
};

/** Equal columns that wrap (D193): cards, tiles, short columns of text. Every
 * column has the same width, and the items of a row the same height, whatever
 * is in them. It needs no breakpoints: the number of columns follows its own
 * width. In a list, a `Card` or `Panel` alone in its `<li>` is as tall as the
 * row. For one column, or a row of tags or buttons, use `Stack`. */
export function Grid({
  minColumnWidth = 240,
  gap,
  stretch = false,
  as: Tag = "div",
  className,
  style,
  children,
  ref,
  ...rest
}: GridProps) {
  const cls = [styles.grid, gap === undefined ? styles.gapDefault : gapClass[gap], stretch && styles.stretch, className].filter(Boolean).join(" ");
  return (
    <Tag
      ref={ref as Ref<never>}
      // Safari drops the role from a list without markers unless it is said.
      role={Tag === "div" ? undefined : "list"}
      data-psi-grid=""
      className={cls}
      style={{ "--_psi-grid-min": `${minColumnWidth}px`, ...style } as CSSProperties}
      {...rest}
    >
      {children}
    </Tag>
  );
}
