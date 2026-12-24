import { Children, Fragment, isValidElement } from "react";
import type { ReactNode } from "react";
import styles from "./message.module.css";

/** Whether the first or last thing the message shows is text with no element of
 * its own, which CSS cannot see; null when it shows nothing. */
function textAt(edge: "start" | "end", node: ReactNode): boolean | null {
  const children = Children.toArray(node);
  if (edge === "end") children.reverse();
  for (const child of children) {
    if (isValidElement<{ children?: ReactNode }>(child)) {
      if (child.type !== Fragment) return false;
      const inside = textAt(edge, child.props.children);
      if (inside !== null) return inside;
    } else if (String(child).trim() !== "") return true;
  }
  return null;
}

/** `cond && <Button/>` gives false: React draws nothing for it, and neither
 * should the line around it. */
const isShown = (node: ReactNode) => node != null && typeof node !== "boolean" && node !== "";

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
        data-leading-text={textAt("start", children) ? "" : undefined}
        data-trailing-text={textAt("end", children) ? "" : undefined}
      >
        {prefix && <span className="psi-sr-only">{prefix}</span>}
        {isShown(title) && <strong className={styles.title}>{title}</strong>}
        {children}
      </div>
      {isShown(action) && <div className={styles.action} data-psi-message-action="">{action}</div>}
    </div>
  );
}
