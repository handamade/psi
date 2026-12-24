/** The control inside Psi's wrapper around a `trigger` (D53, D198). A trigger
 * can be a Tooltip, whose own element is a span around the control. */
export const triggerElement = (box: HTMLElement | null): HTMLElement | null =>
  box?.querySelector<HTMLElement>("button, a, [tabindex]") ?? null;
