import type { KeyboardEvent, KeyboardEventHandler, SyntheticEvent } from "react";

/** D179: `aria-disabled` as React accepts it, a boolean or its string. */
export const isAriaDisabled = (value: unknown): boolean => value === true || value === "true";

/** Takes the place of `onClick` on an aria-disabled button. A pointer, Enter,
 * Space and a form's implicit submission all end in a click: cancelling it
 * stops the submit or popover it would cause, and stopping it keeps it from the
 * React handlers around the button, such as a clickable row's, which never hear
 * a `disabled` one either. A native listener inside React's root still does.
 * `onClickCapture` still runs. */
export const blockPress = (event: SyntheticEvent): void => {
  event.preventDefault();
  event.stopPropagation();
};

/** Enter clicks a link only while it has an href, and a blocked link has none:
 * click it here, so `onClickCapture` hears the keyboard as it hears a pointer. */
export const pressOnEnter =
  (onKeyDown: KeyboardEventHandler<HTMLAnchorElement> | undefined) =>
  (event: KeyboardEvent<HTMLAnchorElement>): void => {
    onKeyDown?.(event);
    if (event.key === "Enter" && !event.defaultPrevented) event.currentTarget.click();
  };
