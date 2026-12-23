/* No token family and no CSS Module, as CursorPagination has none: every
   visual is Button's, which binds its own tokens and draws the focus ring. */
import { useEffect } from "react";
import type { Ref } from "react";
import { useWords } from "../PsiProvider/words.js";
import { Button } from "../Button/Button.js";
import type { ButtonProps } from "../Button/Button.js";
import { IconCopy } from "../icons/index.js";

export interface CopyButtonProps {
  /** The text written to the clipboard. */
  value: string;
  /** Visible text of the button. @default "Copy" */
  label?: string;
  /** Accessible name, for a button whose visible label does not say what it
   * copies: in a table every row's button would be named "Copy" (D182). It must
   * begin with `label`, as "Copy invoice number INV-204" begins with "Copy", so
   * that a person who says the word on the screen reaches the button. Translate
   * it with `label`. Development builds warn when it does not begin so. */
  "aria-label"?: string;
  /** Button height in px. Without it, 32, or 24 under data-psi-density="compact" (D174). @default 32 */
  size?: 24 | 32 | 40 | 48;
  /** Button variant. @default "ghost" */
  variant?: ButtonProps["variant"];
  /** Called with the outcome once the clipboard write settles. `"failed"` covers
   * a rejected write and an environment with no clipboard API. */
  onCopy?: (result: "copied" | "failed") => void;
  className?: string;
  /** Forwarded ref to the `<button>` (D182). */
  ref?: Ref<HTMLButtonElement>;
}

/** Not a live region: it renders no role and no `aria-live`, never changes its
 * label or icon after a copy, and announces nothing. The application speaks
 * the result — route `onCopy` through its announcer or a Toast (D86).
 *
 * Copies `value` to the clipboard when pressed. A `Button` with a leading
 * `IconCopy` and a visible label; the icon only reinforces the word. */
export function CopyButton({
  value,
  label,
  size,
  variant = "ghost",
  onCopy,
  className,
  "aria-label": ariaLabel,
  ref,
}: CopyButtonProps) {
  const words = useWords("CopyButton");
  const shown = label ?? words.label ?? "Copy";
  const misnamed = ariaLabel !== undefined && !ariaLabel.trim().toLowerCase().startsWith(shown.trim().toLowerCase());
  useEffect(() => {
    if (!misnamed || process.env.NODE_ENV === "production") return;
    console.warn(
      `Psi CopyButton: aria-label "${ariaLabel}" must begin with the visible label "${shown}", ` +
        "or a person who says the word on the screen cannot reach the button (WCAG 2.5.3).",
    );
    // Once per button: a value in the name may change on every row update.
  }, [misnamed]);

  return (
    <Button
      ref={ref as Ref<HTMLButtonElement | HTMLAnchorElement>}
      type="button"
      aria-label={ariaLabel}
      variant={variant}
      size={size}
      className={className}
      onClick={() => {
        const clip = typeof navigator !== "undefined" ? navigator.clipboard : undefined;
        if (!clip?.writeText) {
          onCopy?.("failed");
          return;
        }
        clip.writeText(value).then(
          () => onCopy?.("copied"),
          () => onCopy?.("failed"),
        );
      }}
    >
      <IconCopy size={16} aria-hidden="true" />
      <span>{shown}</span>
    </Button>
  );
}
