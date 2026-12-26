import { useState } from "react";
import type { RefObject } from "react";
import { useFormReset } from "./useFormReset.js";

/** D226: a form's reset puts a native checkbox or select back as it was first
 * drawn, and React is not told. Drawing it again gives a controlled one the app's
 * value. */
export function useRedrawOnReset(ref: RefObject<HTMLInputElement | HTMLSelectElement | null>) {
  const [, redraw] = useState(0);
  useFormReset(ref, () => {
    const el = ref.current;
    // React compares a press with the last `checked` it has seen, and would take
    // the first one after a reset for no change. This shows it the new one.
    if (el && "checked" in el) el.checked = Boolean(el.checked);
    redraw((n) => n + 1);
  });
}
