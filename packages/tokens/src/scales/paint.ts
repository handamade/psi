/** `--psi-transparent` (D189): no paint, as a token. For any `-bg`, `-fg` or
 * `-border` key, so an app that forbids literal values can turn a surface or a
 * line off. The scope gate takes it on every colour key, and the contrast gate
 * reads it as no paint: text on it is held against the page behind it. */
export const transparentPaint = "transparent";
