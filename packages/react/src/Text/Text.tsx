import type { HTMLAttributes, ReactNode, Ref } from "react";
import { useStruckWord } from "../PsiProvider/words.js";
import styles from "./text.module.css";

type Size = 12 | 14 | 16 | 18 | 24;
type Weight = "regular" | "medium";

export interface TextProps extends HTMLAttributes<HTMLElement> {
  /** The text. */
  children?: ReactNode;
  /** The element. A heading's level follows the document outline, its size
   * the design, so `as` and `size` are separate. An `h2` to `h4` is in the
   * heading font, `--psi-font-heading`, which is the body's until a theme or
   * your app sets it (D195). @default "p" */
  as?: "p" | "span" | "div" | "h2" | "h3" | "h4";
  /** Font size in px; each size carries its own line height. 24 is for a
   * headline figure (D193): add `className="psi-tabular"` when it changes. The
   * page's title is `PageHeading`. @default 14 */
  size?: Size;
  /** @default "regular" */
  weight?: Weight;
  /** `secondary` for supporting text. @default "primary" */
  tone?: "primary" | "secondary";
  /** The sentence is no longer current: strikes it with `.psi-struck` and
   * starts it with a visually hidden word, because a line is not announced
   * (D153). `.psi-struck` sets the line, its thickness from the font and its
   * colour from the text, and nothing else. Keeps `tone`; add
   * `tone="secondary"` to quieten it too. In a test read `data-struck`, not
   * the computed style: jsdom computes no rule in a cascade layer (D173).
   * @default false */
  struck?: boolean;
  /** The hidden word a struck Text starts with. A string replaces it (a
   * translation, or a closer word such as "Moved:"); null drops it, when the
   * sentence already says so. @default "No longer current:" */
  struckLabel?: string | null;
  /** Forwarded ref to the element. */
  ref?: Ref<HTMLElement>;
}

const styleClass: Record<`${Size}${Weight}`, string> = {
  "12regular": styles.s12Regular, "12medium": styles.s12Medium,
  "14regular": styles.s14Regular, "14medium": styles.s14Medium,
  "16regular": styles.s16Regular, "16medium": styles.s16Medium,
  "18regular": styles.s18Regular, "18medium": styles.s18Medium,
  "24regular": styles.s24Regular, "24medium": styles.s24Medium,
};

/** D195: the same sizes in the heading face, for h2 to h4. */
const headingClass: typeof styleClass = {
  "12regular": styles.h12Regular, "12medium": styles.h12Medium,
  "14regular": styles.h14Regular, "14medium": styles.h14Medium,
  "16regular": styles.h16Regular, "16medium": styles.h16Medium,
  "18regular": styles.h18Regular, "18medium": styles.h18Medium,
  "24regular": styles.h24Regular, "24medium": styles.h24Medium,
};
const HEADINGS: ReadonlySet<string> = new Set(["h2", "h3", "h4"]);

/** A line or paragraph of text at one of Psi's text styles (D109). It gives a
 * pattern tree an element per line, so a headline and its explanation do not
 * run together. Margin 0: a Stack's gap does the spacing. */
export function Text({
  as: Tag = "p",
  size = 14,
  weight = "regular",
  tone = "primary",
  struck = false,
  struckLabel,
  className,
  children,
  ref,
  ...rest
}: TextProps) {
  const struckWord = useStruckWord(struckLabel);
  const face = HEADINGS.has(Tag) ? headingClass : styleClass;
  const cls = [styles.text, face[`${size}${weight}`], tone === "secondary" && styles.secondary, struck && "psi-struck", className]
    .filter(Boolean)
    .join(" ");
  return (
    <Tag ref={ref as Ref<never>} className={cls} {...rest} {...(struck && { "data-struck": "" })}>
      {struck && struckWord != null && <span className="psi-sr-only">{struckWord}</span>}
      {children}
    </Tag>
  );
}
