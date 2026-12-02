/** The width of every line Psi draws as a border, in px (D157): fields,
 * surfaces, popups, separators and `.psi-control`. One value, because Psi draws
 * one width.
 *
 * px, not rem, as the focus ring is: a line should not grow with the text
 * size. A theme may set it through `componentOverrides` (`"border-width"`), to a
 * px length of 1 or more; the theme gate refuses the rest. Component CSS uses it
 * inside calc(), so it must always carry a unit. */
export const borderWidth = 1;
