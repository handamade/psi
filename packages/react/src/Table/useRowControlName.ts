import { useCallback, useContext, useId, useLayoutEffect, useSyncExternalStore } from "react";
import { TableStoreContext } from "./TableContext.js";

/** The name of a control Psi puts in a row: its checkbox, its open button. Most
 * specific first (D128): `own`; then `label` followed by the row header, by
 * `aria-labelledby` naming the control itself and that cell, so it follows the
 * cell's content; then `label` followed by the row's 1-based position. Never the
 * raw rowId. */
export function useRowControlName({ rowId, label, own, headerId }: { rowId: string; label: string; own?: string; headerId?: string }) {
  const store = useContext(TableStoreContext);
  const id = useId();
  const byHeader = own === undefined && headerId !== undefined;
  // The position names the control only when nothing better does, so only then
  // does this row listen for it: a row named by its header does not render when
  // rows above it come or go (D172).
  const byPosition = own === undefined && !byHeader;
  const readPosition = useCallback(() => (byPosition ? store.positionOf(rowId) : 0), [store, rowId, byPosition]);
  const position = useSyncExternalStore(store.subscribe, readPosition, readPosition);
  useLayoutEffect(() => (byPosition ? store.watchPositions() : undefined), [store, byPosition]);
  return {
    id,
    "aria-label": own ?? (byHeader || position === 0 ? label : `${label} ${position}`),
    "aria-labelledby": byHeader ? `${id} ${headerId}` : undefined,
  };
}
