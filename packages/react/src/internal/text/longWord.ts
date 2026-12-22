// packages/react/src/internal/text/longWord.ts
import { Children, isValidElement } from "react";
import type { ReactNode } from "react";

const textOf = (node: ReactNode): string =>
  Children.toArray(node)
    .map((child) =>
      isValidElement<{ children?: ReactNode }>(child) ? textOf(child.props.children) : String(child),
    )
    .join("");

/** D176: whether the text holds a run of 30 or more characters without a space,
 * such as an identifier or a path. CSS cannot ask this: letting a column break
 * any word also lets it shrink until ordinary words break. Text that a
 * component renders by itself is not seen. */
export function hasLongWord(node: ReactNode): boolean {
  return /\S{30}/.test(textOf(node));
}
