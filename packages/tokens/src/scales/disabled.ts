/** How much of a disabled control shows, from 0 to 1 (D215): every faded
 * control and `.psi-control` read it, so an app changes the disabled look in
 * one place. A control that keeps focus while it is off shows at least 0.7 of
 * itself under the focus ring, because opacity fades the ring too (D179).
 *
 * A theme may set it through `componentOverrides` (`"disabled-opacity"`), to a
 * number above 0 and up to 1; the theme gate refuses the rest. Rows of text
 * that are off (a menu item, a tab) use their `-fg-disabled` token instead, and
 * forced colours paint grey text at full strength whatever this says. */
export const disabledOpacity = 0.4;
