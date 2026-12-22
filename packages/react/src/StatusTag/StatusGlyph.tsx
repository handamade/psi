import type { SVGAttributes, Ref } from "react";
import styles from "./status-tag.module.css";
import type { StatusVariant } from "../Toast/status.js";

export interface StatusGlyphProps extends Omit<SVGAttributes<SVGSVGElement>, "children" | "width" | "height"> {
  /** Which status to draw: a circle with a check, a triangle with an
   * exclamation mark, a diamond with a cross, or a dashed ring for
   * `neutral`. */
  status: StatusVariant;
  /** Width and height in px. @default 12 */
  size?: number;
  /** Forwarded ref to the `<svg>`. */
  ref?: Ref<SVGSVGElement>;
}

/* In a 16-unit box. Each path is the outline followed by its mark, and the
   even-odd fill makes the mark a hole, so it shows whatever the shape sits on:
   a tint, a solid fill, a page. No second colour to keep in step. */
const paths: Record<Exclude<StatusVariant, "neutral">, string> = {
  success:
    "M8 1a7 7 0 1 1 0 14a7 7 0 0 1 0-14z" +
    "M3.69 8.81L6.92 12.04L12.23 6.38L10.77 5.02L6.88 9.16L5.11 7.39Z",
  warning:
    "M6.9 1.9a1.25 1.25 0 0 1 2.2 0L15.2 13.1a1.25 1.25 0 0 1-1.1 1.85H1.9a1.25 1.25 0 0 1-1.1-1.85z" +
    "M7.05 5.4h1.9v4.6h-1.9z" +
    "M7.05 11.2h1.9v1.9h-1.9z",
  danger:
    "M8.88 .8L15.2 7.12a1.25 1.25 0 0 1 0 1.76L8.88 15.2a1.25 1.25 0 0 1-1.76 0L.8 8.88a1.25 1.25 0 0 1 0-1.76L7.12 .8a1.25 1.25 0 0 1 1.76 0z" +
    "M10.23 4.43L11.57 5.77L9.34 8L11.57 10.23L10.23 11.57L8 9.34L5.77 11.57L4.43 10.23L6.66 8L4.43 5.77L5.77 4.43L8 6.66Z",
};

/** The shape of a status on its own, for a lamp, a legend or a chart marker.
 * Each status has its own outline, so it still reads in one colour and at
 * 12px. It is always `aria-hidden`: put the word beside it. */
export function StatusGlyph({ status, size = 12, className, ref, ...rest }: StatusGlyphProps) {
  return (
    <svg
      ref={ref}
      viewBox="0 0 16 16"
      className={[styles.glyph, styles[`${status}Glyph`], className].filter(Boolean).join(" ")}
      {...rest}
      width={size}
      height={size}
      data-status={status}
      aria-hidden="true"
    >
      {status === "neutral" ? (
        <circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" strokeWidth={2} strokeDasharray="2.7 2.012" />
      ) : (
        <path d={paths[status]} fill="currentColor" fillRule="evenodd" />
      )}
    </svg>
  );
}
