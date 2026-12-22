import type { SyntheticEvent } from "react";

/** D179: `aria-disabled` as React accepts it, a boolean or its string. */
export const isAriaDisabled = (value: unknown): boolean => value === true || value === "true";

/** Takes the place of `onClick` on an aria-disabled button. A pointer, Enter,
 * Space and a form's implicit submission all end in a click: cancelling it
 * stops the submit or popover it would cause, and stopping it keeps it from a
 * clickable row around the button, which never hears a `disabled` one either.
 * `onClickCapture` still runs. */
export const blockPress = (event: SyntheticEvent): void => {
  event.preventDefault();
  event.stopPropagation();
};
