import { useCallback } from "react";
import type { Ref, RefCallback, RefObject } from "react";

/** Fills one ref and returns what undoes it: the cleanup the callback returned
 * (React 19), or, when it returned none, a call with `null`. */
function attach<T>(ref: Ref<T> | undefined, node: T): () => void {
  if (typeof ref === "function") {
    const cleanup = ref(node);
    return typeof cleanup === "function" ? cleanup : () => void ref(null);
  }
  if (ref) ref.current = node;
  return () => {
    if (ref) ref.current = null;
  };
}

/** D182: one ref callback that fills a component's own ref and its caller's,
 * and a third one, such as that of an element Psi clones (D204).
 *
 * It is the same function while the refs are the same, so a re-render does not
 * detach and attach again. It always returns a cleanup: that clears `own`, then
 * does what React does for a single ref (`attach`). */
export function useMergedRef<T>(
  own: RefObject<T | null>,
  ref: Ref<T> | undefined,
  also?: Ref<T> | undefined,
): RefCallback<T> {
  return useCallback(
    (node: T) => {
      own.current = node;
      const detach = attach(ref, node);
      const detachAlso = attach(also, node);
      return () => {
        own.current = null;
        detach();
        detachAlso();
      };
    },
    [own, ref, also],
  );
}
