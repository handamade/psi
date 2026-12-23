import { Children, cloneElement, Fragment, isValidElement, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import type { HTMLAttributes, ReactNode, Ref } from "react";
import { Button } from "../Button/Button.js";
import { IconChevronDown } from "../icons/index.js";
import scroll from "../ScrollRegion/scroll-region.module.css";
import { useWords } from "../PsiProvider/words.js";
import styles from "./long-list.module.css";

interface LongListOwnProps extends Omit<HTMLAttributes<HTMLDivElement>, "role" | "aria-label" | "aria-labelledby"> {
  /** The items, each an `<li>`. All of them: the list hides and counts them
   * itself. A component that renders several `<li>`s counts as one item. */
  children: ReactNode;
  /** The button's words while items are hidden, given how many are. Return the
   * translated words with their plural, and the number in the reader's
   * notation. @default "Show 17 more" */
  moreLabel?: (hidden: number) => string;
  /** The button's words while every item shows. @default "Show less" */
  lessLabel?: string;
  className?: string;
  /** Forwarded ref to the root `<div>`. */
  ref?: Ref<HTMLDivElement>;
}

/** One of the two names is required. */
interface LongListLabel {
  /** The accessible name: what the list holds ("Refused rows"). Pass this or
   * `aria-labelledby`; one of the two is required. */
  "aria-label": string;
  /** The id of the visible text that names the list. */
  "aria-labelledby"?: string;
}
interface LongListLabelledBy {
  /** The accessible name: what the list holds ("Refused rows"). Pass this or
   * `aria-labelledby`; one of the two is required. */
  "aria-label"?: string;
  /** The id of the visible text that names the list. */
  "aria-labelledby": string;
}

export type LongListProps = LongListOwnProps & (LongListLabel | LongListLabelledBy);

const NO_NAME_WARNING = "Psi LongList: aria-label and aria-labelledby are both empty; the list has no name.";

// English words, so English digits: the same on a server and in any browser.
const english = new Intl.NumberFormat("en-US");
const defaultMoreLabel = (hidden: number) => `Show ${english.format(hidden)} more`;

/** The items, with fragments opened: `<>{rows}</>` is its rows, not one item. */
function itemsOf(node: ReactNode): ReactNode[] {
  return Children.toArray(node).flatMap((child) =>
    isValidElement<{ children?: ReactNode }>(child) && child.type === Fragment
      ? itemsOf(child.props.children).map((item) =>
          isValidElement(item) ? cloneElement(item, { key: `${child.key}${item.key}` }) : item,
        )
      : [child],
  );
}

/** A list that starts as its first item and a button, "Show 17 more" (D176): the
 * rows an upload refused, in an `InlineAlert`. Open, it shows every item and
 * "Show less"; past 320px (`--psi-scroll-region-max-height`) the items scroll
 * above the button. A list of two shows both, with no button.
 *
 * It keeps its own state. Closing scrolls the button back into view when it has
 * left it; under a sticky page header, set `scroll-padding-top` on the page. It
 * prints as it stands: open, every item; closed, the first and "Show 17 more"
 * (D193). Put the count in the message's title, where it is
 * always seen. For a log or other text that scrolls, use `ScrollRegion`. */
export function LongList({
  children,
  moreLabel,
  lessLabel,
  className,
  ref,
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledBy,
  ...rest
}: LongListProps) {
  const words = useWords("LongList");
  const more = moreLabel ?? words.moreLabel ?? defaultMoreLabel;
  const less = lessLabel ?? words.lessLabel ?? "Show less";
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [scrolls, setScrolls] = useState(false);
  const [above, setAbove] = useState(false);
  const [below, setBelow] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const items = itemsOf(children);
  // One hidden item would take no more room than the button.
  const collapses = items.length > 2;
  const shown = collapses && !open ? items.slice(0, 1) : items;

  const named = Boolean(ariaLabel || ariaLabelledBy);
  const warned = useRef(false);
  useEffect(() => {
    if (process.env.NODE_ENV === "production" || named || warned.current) return;
    warned.current = true;
    console.warn(NO_NAME_WARNING);
  }, [named]);

  // Only a box that scrolls needs a tab stop, and with it a role and the name. An
  // edge with items beyond it gets a line. 1px: scrollTop has fractions.
  const measure = () => {
    const box = boxRef.current;
    if (!box) return;
    const overflows = box.scrollHeight > box.clientHeight || box.scrollWidth > box.clientWidth;
    // A focused box stays a tab stop until focus leaves it: without tabIndex the
    // browser would drop focus to <body>.
    setScrolls((was) => overflows || (was && box.ownerDocument.activeElement === box));
    setAbove(box.scrollTop >= 1);
    setBelow(box.scrollHeight - box.clientHeight - box.scrollTop >= 1);
  };
  useLayoutEffect(() => {
    const box = boxRef.current!;
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(box);
    observer.observe(box.firstElementChild!);
    return () => observer.disconnect();
  }, [shown.length]);

  // Closing moves the button up by as much as the box was tall.
  const wasOpen = useRef(open);
  useLayoutEffect(() => {
    if (wasOpen.current && !open) buttonRef.current?.scrollIntoView?.({ block: "nearest" });
    wasOpen.current = open;
  }, [open]);

  const name = { "aria-label": ariaLabel || undefined, "aria-labelledby": ariaLabelledBy || undefined };

  return (
    <div {...rest} ref={ref} className={[styles.longList, className].filter(Boolean).join(" ")} data-psi-long-list="">
      <div
        className={styles.frame}
        data-scrolls={scrolls ? "" : undefined}
        data-above={above ? "" : undefined}
        data-below={below ? "" : undefined}
      >
        <div
          ref={boxRef}
          className={scroll.scrollRegion}
          onScroll={measure}
          onBlur={measure}
          {...(scrolls ? { role: "region", tabIndex: 0, ...name } : undefined)}
        >
          {/* The role is the element's own; Safari drops it from a list without
              bullets unless it is said. */}
          <ul id={listId} role="list" className={styles.list} {...(scrolls ? undefined : name)}>
            {shown}
          </ul>
        </div>
      </div>
      {collapses && (
        <Button
          ref={buttonRef as Ref<HTMLButtonElement & HTMLAnchorElement>}
          type="button"
          variant="ghost"
          size={24}
          className={styles.toggle}
          aria-expanded={open}
          aria-controls={listId}
          onClick={() => setOpen(!open)}
        >
          {/* An element, so that Button takes the icon for a trailing one. */}
          <span>{open ? less : more(items.length - 1)}</span>
          <IconChevronDown aria-hidden="true" />
        </Button>
      )}
    </div>
  );
}
