import { useId } from "react";
import type { HTMLAttributes, Ref } from "react";
import styles from "./tag.module.css";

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

/** Compact label for status or category; semantic variants, optional subtle
 * tint and dismiss button. The element carries `data-psi-tag`, `data-variant`,
 * and `data-subtle` / `data-struck` when set — the stable hooks for tests and
 * selectors; class names are private (D153). */
export function Tag({
  variant = "neutral",
  subtle = false,
  struck = false,
  struckLabel = "No longer current:",
  onDismiss,
  dismissLabel,
  className,
  children,
  ref,
  ...rest
}: TagProps) {
  const id = useId();
  const labelId = `${id}-label`;
  const buttonId = `${id}-dismiss`;
  const variantMap = subtle ? subtleVariantClass : variantClass;
  const cls = [styles.tag, variantMap[variant], className]
    .filter(Boolean)
    .join(" ");

  return (
    <span
      ref={ref}
      className={cls}
      {...rest}
      data-psi-tag=""
      data-variant={variant}
      data-subtle={subtle ? "" : undefined}
      data-struck={struck ? "" : undefined}
    >
      {struck && struckLabel != null && (
        <span className="psi-sr-only">{struckLabel}</span>
      )}
      <span
        id={labelId}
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
          onClick={onDismiss}
          data-psi-tag-dismiss=""
          {...(dismissLabel !== undefined
            ? { "aria-label": dismissLabel }
            : {
                "aria-label": "Remove",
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
