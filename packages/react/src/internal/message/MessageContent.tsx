import { Children, Fragment, isValidElement } from "react";
import type { ReactNode } from "react";
import styles from "./message.module.css";

/** Whether the first thing the message shows is text with no element of its
 * own, which CSS cannot see; null when it shows nothing. */
function leadsWithText(node: ReactNode): boolean | null {
  for (const child of Children.toArray(node)) {
    if (isValidElement<{ children?: ReactNode }>(child)) {
      if (child.type !== Fragment) return false;
      const inside = leadsWithText(child.props.children);
      if (inside !== null) return inside;
    } else if (String(child).trim() !== "") return true;
  }
  return null;
}

interface MessageContentProps {
  /** The visually hidden status word. */
  prefix: string | null;
  title: ReactNode;
  children: ReactNode;
  action: ReactNode;
}

/** D176: what InlineAlert and Banner share: the message, and the action beside
 * it or, in a narrow message, under it. */
export function MessageContent({ prefix, title, children, action }: MessageContentProps) {
  return (
    <div className={styles.content}>
      <div
        className={styles.body}
        data-psi-message-body=""
        data-leading-text={leadsWithText(children) ? "" : undefined}
      >
        {prefix && <span className="psi-sr-only">{prefix}</span>}
        {title != null && <strong className={styles.title}>{title}</strong>}
        {children}
      </div>
      {action != null && <div className={styles.action}>{action}</div>}
    </div>
  );
}
