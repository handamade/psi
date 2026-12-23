import { useCallback } from "react";
import type { Ref, RefCallback, RefObject } from "react";

/** D182: one ref callback that fills a component's own ref and its caller's.
 *
 * It is the same function while the caller's ref is the same, so a re-render
 * does not detach and attach again. It always returns a cleanup: that clears
 * `own`, then does what React does for a single ref, which is to run the
 * cleanup the caller's callback returned (React 19), or, when it returned
 * none, to call it with `null`. */
export function useMergedRef<T>(own: RefObject<T | null>, ref: Ref<T> | undefined): RefCallback<T> {
  return useCallback(
    (node: T) => {
      own.current = node;
      const cleanup = typeof ref === "function" ? ref(node) : undefined;
      if (ref && typeof ref === "object") ref.current = node;
      return () => {
        own.current = null;
        if (typeof cleanup === "function") cleanup();
        else if (typeof ref === "function") ref(null);
        else if (ref) ref.current = null;
      };
    },
    [own, ref],
  );
}
