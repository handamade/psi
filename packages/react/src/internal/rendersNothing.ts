import type { ReactNode } from "react";

/** True for what React draws nothing for, so that `action={canUndo && <Button/>}`
 * is no action when `canUndo` is false (D190). */
export function rendersNothing(node: ReactNode): boolean {
  return node == null || typeof node === "boolean" || node === "";
}
