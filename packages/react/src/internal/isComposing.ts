import type { KeyboardEvent } from "react";

/** Whether a key belongs to an input method, which types Chinese, Japanese or
 * Korean, and not to the field (D210). Safari sends the Enter that ends a
 * composition after it, when `isComposing` is false again: 229 for a key code
 * tells. */
export const isComposing = (event: KeyboardEvent): boolean => event.nativeEvent.isComposing || event.keyCode === 229;
