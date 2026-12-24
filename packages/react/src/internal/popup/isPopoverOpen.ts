export function isPopoverOpen(el: HTMLElement): boolean {
  return el.hasAttribute("data-open") || el.matches(":popover-open");
}
