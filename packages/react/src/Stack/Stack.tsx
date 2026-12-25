import type { HTMLAttributes, ReactNode, Ref } from "react";
import styles from "./stack.module.css";

type Gap = 4 | 8 | 12 | 16 | 24 | 32;

export interface StackProps extends HTMLAttributes<HTMLDivElement> {
  /** Stack contents, laid out in the order they are written. */
  children?: ReactNode;
  /** `row` puts small things side by side and wraps them onto the next line
   * (D193): tags, buttons, icons. For filters and other controls use
   * `Toolbar`, and for boxes of one width `Grid`. @default "column" */
  direction?: "column" | "row";
  /** Space between children in px, from the space scale; in a row, between its
   * lines too. @default 16 */
  gap?: Gap;
  /** Cross-axis alignment. In a column, `stretch` (the default there) makes
   * each child full width, but for a Tag, a StatusTag and a Count, which keep
   * their own, and `start` keeps a Button or a short line at its own width. In a
   * row the default is `center`. */
  align?: "stretch" | "start" | "center" | "end";
  /** Forwarded ref to the root element. */
  ref?: Ref<HTMLDivElement>;
}

const gapClass: Record<Gap, string> = {
  4: styles.gap4, 8: styles.gap8, 12: styles.gap12, 16: styles.gap16, 24: styles.gap24, 32: styles.gap32,
};
const alignClass: Record<NonNullable<StackProps["align"]>, string | undefined> = {
  stretch: undefined,
  start: styles.alignStart,
  center: styles.alignCenter,
  end: styles.alignEnd,
};

/** A column, or a row that wraps, with a gap from the space scale (D109, D193).
 * A plain <div> with no role. It gives a pattern tree a layout context, which
 * Panel and the psi-gap-* utilities do not. */
export function Stack({ direction = "column", gap = 16, align, className, children, ref, ...rest }: StackProps) {
  const row = direction === "row";
  const cls = [styles.stack, row && styles.row, gapClass[gap], alignClass[align ?? (row ? "center" : "stretch")], className]
    .filter(Boolean)
    .join(" ");
  return (
    <div ref={ref} className={cls} {...rest}>
      {children}
    </div>
  );
}
