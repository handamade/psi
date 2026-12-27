import type { HTMLAttributes, ReactNode, Ref } from "react";
import { useStruckWord } from "../PsiProvider/words.js";
import { drawsOwnStrike, NO_LINE } from "../internal/ownStrike.js";
import styles from "./description-list.module.css";

export interface DescriptionItemProps extends HTMLAttributes<HTMLDivElement> {
  /** The value — renders the <dd>. */
  children?: ReactNode;
  /** The term — renders the `<dt>`. */
  term: ReactNode;
  /** The value is no longer current: strikes the `<dd>` with `.psi-struck` and
   * starts it with a visually hidden word, because a line is not announced.
   * Between tags and counts with nothing but spaces there is no line (D227).
   * The term stays as it is. The wrapper carries `data-struck`, the hook for
   * tests (D173). @default false */
  struck?: boolean;
  /** The hidden word a struck value starts with. A string replaces it (a
   * translation, or a closer word such as "Moved:"); null drops it, when the
   * value already says so. @default "No longer current:" */
  struckLabel?: string | null;
  /** Forwarded ref to the group wrapper. */
  ref?: Ref<HTMLDivElement>;
}

/** One term/value pair. The term is a prop and the value is children,
 * matching Field's `label` idiom rather than inventing a two-slot shape.
 *
 * Renders `<div><dt/><dd/></div>`. The wrapper is the HTML5-sanctioned
 * grouping element for a `<dl>`, so the `<dt>`/`<dd>` association assistive
 * tech relies on is intact — and it keeps both layouts to one CSS rule each
 * instead of fighting a single grid to space pairs differently from the
 * term/value inside a pair. */
export function DescriptionItem({
  term,
  struck = false,
  struckLabel,
  className,
  children,
  ref,
  ...rest
}: DescriptionItemProps) {
  const struckWord = useStruckWord(struckLabel);
  return (
    <div ref={ref} className={[styles.item, className].filter(Boolean).join(" ")} {...rest} {...(struck && { "data-struck": "" })}>
      <dt className={styles.term}>{term}</dt>
      <dd
        className={[styles.value, struck && "psi-struck"].filter(Boolean).join(" ")}
        style={struck && drawsOwnStrike(children) ? NO_LINE : undefined}
      >
        {struck && struckWord != null && <span className="psi-sr-only">{struckWord}</span>}
        {children}
      </dd>
    </div>
  );
}
