import { useContext, useEffect } from "react";
import type { HTMLAttributes, Ref } from "react";
import { FormatsContext } from "../PsiProvider/useFormat.js";
import { useWords } from "../PsiProvider/words.js";
import { writePrice } from "./writePrice.js";
import styles from "./price.module.css";

export interface PriceProps extends Omit<HTMLAttributes<HTMLSpanElement>, "children"> {
  /** The price. A string such as `"1.08512"` keeps every digit; a number has
   * what JavaScript kept of it. `null`, `undefined` or `""` is a missing price,
   * shown as "—". */
  value: string | number | null | undefined;
  /** Decimal places, 5 for most currency pairs and 3 for the yen's. A shorter
   * price is filled up with zeros. A longer one is shown whole and warns in
   * development, because Psi never rounds a price: round it as your market
   * does before you pass it. */
  decimals: number;
  /** Where the two large digits are: the decimal place of the second. The digits
   * after it are raised. By default the last even place, which is 4 for 5 and 4
   * decimals, and 2 for 3 and 2. */
  pipDecimals?: number;
  /** Height of the large digits in px (18 | 24 | 30). The others take 12, 14 or
   * 16. Without it, 24, or 18 under data-psi-density="compact". @default 24 */
  size?: 18 | 24 | 30;
  /** Which way the price last moved: a small triangle and the market's up or
   * down colour, which follow `data-psi-direction`. `null` is no move yet, and
   * keeps the triangle's room, so the figures stay where they are. */
  move?: "up" | "down" | null;
  /** The price is out of date: secondary text, no market colour, and a dashed
   * line under the figures. A screen reader hears "out of date".
   * @default false */
  stale?: boolean;
  /** The colour of the two large digits (D239). Left out, they are in the page's
   * text colour in a `buy` or a `sell` button, so that they stand out, and in the
   * other figures' colour everywhere else. `"price"` is the other figures' colour
   * there too: the button's label, or the move's. `"text"` is the page's text
   * colour everywhere, except on an `accent`, a `danger` or an `outline` button. A
   * stale price has one colour, and so has one in a theme with a buy or sell label
   * of its own.
   *
   * Changed in 0.51.0: in a `buy` or a `sell` button the large digits were in the
   * label's colour. Pass `pipColor="price"` to keep that. */
  pipColor?: "price" | "text";
  className?: string;
  /** Forwarded ref to the `<span>`. */
  ref?: Ref<HTMLSpanElement>;
}

const sizeClass = { 18: styles.size18, 24: styles.size24, 30: styles.size30 } as const;

/** A market price (D223): the two pip digits large, the last one raised, the
 * rest small, in figures of equal width. A screen reader hears one plain number,
 * then "up", "down" or "out of date", and "No price" for a missing one; the words
 * are `words.Price` on `PsiProvider`, which also sets the locale. It is never a
 * live region. In a `Button` it takes the label's colour, but for the two large
 * digits on a `buy` or a `sell` one (`pipColor`), and is never cut. For a
 * price in a table's column use `useFormat` and `TableCell`. */
export function Price({ value, decimals, pipDecimals, size, move, stale = false, pipColor, className, ref, ...rest }: PriceProps) {
  const { locale } = useContext(FormatsContext);
  const { upLabel = "up", downLabel = "down", staleLabel = "out of date", missingLabel = "No price" } = useWords("Price");
  const missing = value === null || value === undefined || value === "";
  const price = missing ? null : writePrice(value, { decimals, pipDecimals, locale });

  const tooLong = price?.tooLong ?? false;
  useEffect(() => {
    if (!tooLong || process.env.NODE_ENV === "production") return;
    console.warn(
      `Price: ${value} has more decimals than \`decimals\` (${decimals}), and all of them are shown. ` +
        "Round it as your market does before you pass it.",
    );
    // Once per price, not on every update of a feed.
  }, [tooLong]);

  const turn = price && !stale ? move : undefined;
  const cls = [
    styles.price,
    size === undefined ? styles.sizeDefault : sizeClass[size],
    turn === "up" ? styles.up : turn === "down" ? styles.down : undefined,
    price && stale ? styles.stale : undefined,
    className,
  ]
    .filter(Boolean)
    .join(" ");

  const said = price
    ? [price.text, move === "up" ? upLabel : move === "down" ? downLabel : "", stale ? staleLabel : ""].filter(Boolean).join(", ")
    : missingLabel;

  return (
    <span ref={ref} className={cls} data-psi-price="" {...rest}>
      <span className={styles.figure} aria-hidden="true">
        {move !== undefined && (
          <svg className={styles.move} viewBox="0 0 8 8">
            {price && move && <path d={move === "up" ? "M4 1 8 7H0Z" : "M4 7 0 1h8Z"} fill="currentColor" />}
          </svg>
        )}
        {price ? (
          <>
            {price.lead && <span className={styles.small}>{price.lead}</span>}
            {pipColor !== "price" && !stale ? (
              <span className={pipColor === "text" ? `${styles.pips} ${styles.text}` : styles.pips}>{price.pips}</span>
            ) : (
              price.pips
            )}
            {price.rest && (
              <span className={styles.raised}>
                <span className={styles.small}>{price.rest}</span>
              </span>
            )}
          </>
        ) : missing ? (
          "\u2014"
        ) : (
          "\u2013"
        )}
      </span>
      <span className={`psi-sr-only ${styles.said}`}>{said}</span>
    </span>
  );
}
