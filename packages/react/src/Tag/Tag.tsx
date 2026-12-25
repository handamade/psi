import { useContext, useId, useLayoutEffect, useRef } from "react";
import type { FocusEvent, HTMLAttributes, Ref } from "react";
import { useStruckWord, useWords } from "../PsiProvider/words.js";
import styles from "./tag.module.css";
import { controlInPlace } from "../internal/focus/inPlace.js";
import { handBackFocus, isNowhere, useLatestRef, wasDeclined } from "../internal/focus/focusReturn.js";
import type { FocusReturnEvent } from "../internal/focus/focusReturn.js";
import { TagDismissTabIndexContext } from "./dismissTabIndex.js";
import { useMergedRef } from "../internal/useMergedRef.js";

/** Why Tag hands focus back (D153). */
export type TagFocusReturnReason = "tag-removed";

const TAG = "[data-psi-tag]";
const dismissIn = (tag: HTMLElement) =>
  tag.querySelector<HTMLElement>("[data-psi-tag-dismiss]:not(:disabled)");

/** The tags a removed tag is compared against: those in its parent, or, when
 * the parent is an <li>, those in that list (D153). */
function groupOf(tag: HTMLElement): HTMLElement | null {
  const parent = tag.parentElement;
  if (parent?.tagName === "LI" && parent.parentElement) return parent.parentElement;
  return parent;
}
/** The group's own tags: a tag nested deeper, such as a Combobox chip in the
 * same row, belongs to its own group and is never a place to hand focus. */
const tagsIn = (root: HTMLElement | null) =>
  root
    ? Array.from(root.querySelectorAll<HTMLElement>(TAG)).filter((t) => groupOf(t) === root)
    : [];

/** Where focus came from, carried to the tag a removed tag hands focus to.
 * That tag's focus event has no relatedTarget (the focused node is gone), so
 * without this a second removal in a row would lose the origin (D153). */
const handedOrigins = new WeakMap<HTMLElement, HTMLElement>();

type Variant = "neutral" | "accent" | "success" | "warning" | "danger";

export interface TagProps extends HTMLAttributes<HTMLSpanElement> {
  /** Label content. */
  children?: React.ReactNode;
  /** Semantic color variant. @default "neutral" */
  variant?: Variant;
  /** Use tinted background with semantic foreground. @default false */
  subtle?: boolean;
  /** The status is no longer current: strikes the label with `.psi-struck`
   * and puts a visually hidden word before it, because a line is not
   * announced (D153). Keeps the variant's colours. @default false */
  struck?: boolean;
  /** The hidden word a struck tag starts with. A string replaces it (a
   * translation, or a closer word such as "Cancelled:"); null drops it, when
   * the text around the tag already says so. @default "No longer current:" */
  struckLabel?: string | null;
  /** When provided, renders a dismiss button that calls this handler. */
  onDismiss?: () => void;
  /** Replaces the dismiss button's accessible name, which by default is
   * "Remove" followed by the tag's text ("Remove Berlin"), so several
   * dismissible tags each say what they remove (D130, D153). Changed in
   * 0.41.0: the default name is "Remove" followed by the tag's text, not
   * "Dismiss". Pass dismissLabel="Dismiss" to keep the old name. */
  dismissLabel?: string;
  /** Called when the tag that held focus is removed and Psi is about to hand
   * focus on (D147, D153): `event.target` is the dismiss button of the tag
   * now in its place, else the element focused before the tag, else null.
   * Focus your own element to take over, or call `preventDefault()` to leave
   * focus where it is. See the Focus guide. */
  onFocusReturn?: (event: FocusReturnEvent<TagFocusReturnReason>) => void;
  /** Forwarded ref to the underlying `<span>` element. */
  ref?: Ref<HTMLSpanElement>;
}

const variantClass: Record<Variant, string> = {
  neutral: styles.neutral,
  accent: styles.accent,
  success: styles.success,
  warning: styles.warning,
  danger: styles.danger,
};

const subtleVariantClass: Record<Variant, string> = {
  neutral: styles.neutralSubtle,
  accent: styles.accentSubtle,
  success: styles.successSubtle,
  warning: styles.warningSubtle,
  danger: styles.dangerSubtle,
};

/** Compact label for a category or a value; semantic variants, optional subtle
 * tint and dismiss button. For a status, such as a check result, use
 * `StatusTag`, which adds a shape. The element carries `data-psi-tag`,
 * `data-variant`, and `data-subtle` / `data-struck` when set, and a struck
 * tag's label the class `psi-struck`: the stable hooks for tests and
 * selectors. Other class names are private (D153, D173).
 *
 * Changed in 0.46.0: a Tag inside an element with `.psi-struck` is struck
 * too. Before, the line stopped at the tag. To leave one out, move it outside
 * the struck element. A tag in a button is never struck this way.
 *
 * Changed in 0.46.0: the label of a subtle `success`, `warning` or `danger`
 * tag uses `--psi-fg-{status}-on-tint`, not `--psi-fg-{status}`, so it passes
 * AA in a table row. A theme built from your own `fgSuccess`, `fgWarning` or
 * `fgDanger` still colours it. If your CSS sets `--psi-fg-danger` directly,
 * set `--psi-fg-danger-on-tint` too.
 *
 * Changed in 0.47.0: under `data-psi-density="compact"` a tag is 20px tall, not
 * 24, so it fits a 24px table row. Its remove button keeps a 24 by 24 target. For
 * a 24px tag there, put `data-psi-density="default"` on it (D196).
 *
 * Changed in 0.47.0: a subtle `accent` tag's label uses
 * `--psi-fg-accent-on-tint`, not `--psi-fg-accent`, for the same reason, and a
 * subtle `neutral` tag's background is `--psi-fill-tint-neutral`, not
 * `--psi-fill-neutral2`, so it shows on the page and on every table row. If
 * your CSS sets `--psi-fg-accent` directly, set `--psi-fg-accent-on-tint`
 * too.
 *
 * Changed in 0.49.0: a flex column or a grid no longer stretches it: it is as wide
 * as its label, as in a block. If you relied on that, set `inline-size: 100%` on
 * it (D212). A width of your own now includes the padding. A label stays on one
 * line: a tag whose box is narrower is wider than the box. */
export function Tag({
  variant = "neutral",
  subtle = false,
  struck = false,
  struckLabel,
  onDismiss,
  dismissLabel,
  onFocusReturn,
  onFocus,
  onBlur,
  className,
  children,
  ref,
  ...rest
}: TagProps) {
  const struckWord = useStruckWord(struckLabel);
  const words = useWords("Tag");
  const id = useId();
  const labelId = `${id}-label`;
  const buttonId = `${id}-dismiss`;
  const dismissTabIndex = useContext(TagDismissTabIndexContext);
  const variantMap = subtle ? subtleVariantClass : variantClass;
  const cls = [styles.tag, variantMap[variant], className]
    .filter(Boolean)
    .join(" ");

  const innerRef = useRef<HTMLSpanElement | null>(null);
  const cameFrom = useRef<HTMLElement | null>(null);
  const onFocusReturnRef = useLatestRef(onFocusReturn);

  const setRef = useMergedRef(innerRef, ref);

  const handleFocus = (event: FocusEvent<HTMLSpanElement>) => {
    onFocus?.(event);
    const tag = event.currentTarget;
    const from = event.relatedTarget;
    const handed = handedOrigins.get(tag);
    if (isNowhere(from) && handed) {
      // Focus handed on by a removed tag: inherit where focus came from.
      handedOrigins.delete(tag);
      cameFrom.current = handed;
    } else if (from != null && isNowhere(from)) cameFrom.current = null;
    else if (from instanceof HTMLElement && !tag.contains(from)) cameFrom.current = from;
  };

  const handleBlur = (event: FocusEvent<HTMLSpanElement>) => {
    onBlur?.(event);
    const tag = event.currentTarget;
    const to = event.relatedTarget;
    if (to instanceof Node && tag.contains(to)) return;
    // The window losing focus blurs with no relatedTarget but leaves the
    // active element in place; focus has not left the tag.
    if (to == null && tag.contains(tag.ownerDocument.activeElement)) return;
    // Focus left the tag: its origin is stale. The removal cleanup has
    // already captured `from` in a local, so clearing here is safe.
    cameFrom.current = null;
  };

  // D153: a tag removed while it holds focus hands focus on, in D136's order.
  // The layout cleanup runs while the element is still in the document; the
  // microtask runs after React has removed it. A tag still connected then was
  // not removed (StrictMode's simulated unmount, or <Activity>), so it does
  // nothing.
  useLayoutEffect(() => {
    const el = innerRef.current;
    return () => {
      if (!el || !el.contains(el.ownerDocument.activeElement)) return;
      const root = groupOf(el);
      const before = tagsIn(root);
      const from = cameFrom.current;
      queueMicrotask(() => {
        if (el.isConnected || wasDeclined(el)) return;
        const now = root?.isConnected ? tagsIn(root) : [];
        const next = controlInPlace(before, now, el, dismissIn);
        const back = from?.isConnected ? from : null;
        const nextTag = next?.closest<HTMLElement>(TAG) ?? null;
        if (nextTag && back) handedOrigins.set(nextTag, back);
        handBackFocus({
          departing: el,
          candidates: [next, back],
          reason: "tag-removed" as const,
          onFocusReturn: onFocusReturnRef.current ?? undefined,
        });
        // Consumed by the next tag's focus handler, or stale if focus went
        // elsewhere.
        if (nextTag) handedOrigins.delete(nextTag);
      });
    };
  }, []);

  return (
    <span
      ref={setRef}
      className={cls}
      {...rest}
      onFocus={handleFocus}
      onBlur={handleBlur}
      data-psi-tag=""
      data-variant={variant}
      data-subtle={subtle ? "" : undefined}
      data-struck={struck ? "" : undefined}
    >
      {struck && struckWord != null && (
        <span className="psi-sr-only">{struckWord}</span>
      )}
      <span
        // Only the dismiss button reads it, and a generated id makes two equal
        // trees serialise differently.
        id={onDismiss ? labelId : undefined}
        className={[styles.label, struck && "psi-struck"]
          .filter(Boolean)
          .join(" ")}
      >
        {children}
      </span>
      {onDismiss && (
        <button
          type="button"
          id={buttonId}
          className={styles.dismiss}
          tabIndex={dismissTabIndex}
          onClick={onDismiss}
          data-psi-tag-dismiss=""
          {...(dismissLabel !== undefined
            ? { "aria-label": dismissLabel }
            : {
                "aria-label": words.removeLabel ?? "Remove",
                "aria-labelledby": `${buttonId} ${labelId}`,
              })}
        >
          <svg
            width="12"
            height="12"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <line x1="18" y1="6" x2="6" y2="18" />
            <line x1="6" y1="6" x2="18" y2="18" />
          </svg>
        </button>
      )}
    </span>
  );
}
