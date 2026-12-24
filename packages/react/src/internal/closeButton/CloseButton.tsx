import type { MouseEventHandler } from "react";
import { IconButton } from "../../IconButton/IconButton.js";
import { IconClose } from "../../icons/index.js";
import styles from "./close-button.module.css";

interface CloseButtonProps {
  label: string;
  onClick: MouseEventHandler<HTMLButtonElement>;
  /** The component's own placement, on the block axis. */
  className?: string;
  "data-psi-toast-dismiss"?: "";
}

/** D176: the X at the end of a Banner, a Toast or a Dialog. The X, not the
 * button around it, lines up with the padding. No size, so it is 24px under
 * compact density (D196). */
export function CloseButton({ label, className, ...rest }: CloseButtonProps) {
  return (
    <IconButton
      {...rest}
      variant="ghost"
      aria-label={label}
      className={[styles.closeButton, className].filter(Boolean).join(" ")}
    >
      <IconClose aria-hidden="true" />
    </IconButton>
  );
}
