import { useEffect, useRef } from "react";
import type { HTMLAttributes, ReactNode, Ref } from "react";
import styles from "./scroll-region.module.css";

interface ScrollRegionOwnProps
  extends Omit<HTMLAttributes<HTMLDivElement>, "role" | "tabIndex" | "aria-label" | "aria-labelledby"> {
  /** How tall the region grows before it scrolls. A number is px; a string is
   * any CSS length (`"50vh"`). Unset, `--psi-scroll-region-max-height`, 320px. */
  maxBlockSize?: number | string;
  /** `"region"` is a landmark that screen readers list. Use `"group"` on a page
   * with many of them. @default "region" */
  role?: "region" | "group";
  /** What scrolls. */
  children: ReactNode;
  className?: string;
  /** Forwarded ref to the `<div>`. */
  ref?: Ref<HTMLDivElement>;
}

/** One of the two names is required. */
interface ScrollRegionLabel {
  /** The accessible name: what the region holds ("Refused rows"). Pass this or
   * `aria-labelledby`; one of the two is required. */
  "aria-label": string;
  /** The id of the visible text that names the region. */
  "aria-labelledby"?: string;
}
interface ScrollRegionLabelledBy {
  /** The accessible name: what the region holds ("Refused rows"). Pass this or
   * `aria-labelledby`; one of the two is required. */
  "aria-label"?: string;
  /** The id of the visible text that names the region. */
  "aria-labelledby": string;
}

export type ScrollRegionProps = ScrollRegionOwnProps & (ScrollRegionLabel | ScrollRegionLabelledBy);

const NO_NAME_WARNING =
  "Psi ScrollRegion: aria-label and aria-labelledby are both empty; the scrolling region has no name.";

/** A box that scrolls its content once it is taller than 320px: a log in a
 * `Panel`, terms in a `Dialog` (D176). For a list in a message, use `LongList`,
 * which starts as one item.
 *
 * It has a name and is a tab stop, so a keyboard can reach it and scroll it.
 * Keep what must always be seen, such as a count, outside it. A long string
 * wraps; content that cannot wrap scrolls sideways. Printed, it is as tall as its
 * content (D193). For a `Table`, use
 * `TableContainer`, which keeps a sticky header in view. */
export function ScrollRegion({
  maxBlockSize,
  role = "region",
  children,
  className,
  style,
  ref,
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledBy,
  ...rest
}: ScrollRegionProps) {
  const named = Boolean(ariaLabel || ariaLabelledBy);
  const warned = useRef(false);
  useEffect(() => {
    if (process.env.NODE_ENV === "production" || named || warned.current) return;
    warned.current = true;
    console.warn(NO_NAME_WARNING);
  }, [named]);

  return (
    <div
      {...rest}
      ref={ref}
      role={role}
      tabIndex={0}
      aria-label={ariaLabel || undefined}
      aria-labelledby={ariaLabelledBy || undefined}
      data-psi-scroll-region=""
      className={[styles.scrollRegion, className].filter(Boolean).join(" ")}
      style={maxBlockSize === undefined ? style : { ...style, maxBlockSize }}
    >
      {children}
    </div>
  );
}
