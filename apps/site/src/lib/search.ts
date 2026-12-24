/** Opens the header's search dialog from another island, which cannot reach
 * SiteChrome's state (as `announce` reaches AnnounceBridge). One dialog per
 * page, so the shortcut never stacks a second over the first. */
export const OPEN_SEARCH_EVENT = "psi-site:open-search";

export function openSearch(): void {
  window.dispatchEvent(new CustomEvent(OPEN_SEARCH_EVENT));
}
