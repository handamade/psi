import type { KeyboardEvent as ReactKeyboardEvent } from "react";

/** Whether a key belongs to an input method, which types Chinese, Japanese or
 * Korean, and not to the page (D210). Safari sends the Enter or Escape that ends
 * a composition after it, when `isComposing` is false again: 229 for a key code
 * tells. Ask this in every listener for a key that can end one (D227). */
export const isComposing = (event: KeyboardEvent | ReactKeyboardEvent): boolean =>
  ("nativeEvent" in event ? event.nativeEvent : event).isComposing || event.keyCode === 229;
