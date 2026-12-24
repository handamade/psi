import { useCallback } from "react";
import type { RefObject } from "react";

/** A ref for the hidden input that submits a control's value (D199). A form
 * finds a field by its `name`, and the name is on that input, which cannot take
 * focus: `focus()` on it goes to the visible one instead. */
export function useFocusRelay(visible: RefObject<HTMLElement | null>): (hidden: HTMLInputElement | null) => void {
  return useCallback(
    (hidden) => {
      if (!hidden) return;
      // Defined, not assigned: a test tool may have made the prototype's
      // `focus` a getter, and an assignment then throws.
      Object.defineProperty(hidden, "focus", {
        configurable: true,
        writable: true,
        value: (options?: FocusOptions) => visible.current?.focus(options),
      });
    },
    [visible],
  );
}
