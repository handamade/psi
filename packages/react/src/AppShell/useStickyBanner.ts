import { useLayoutEffect } from "react";
import type { RefObject } from "react";

/** Marks main `data-psi-banner-sticky` while its banners can stay in view (D213):
 * they are there and take no more than half of it, or a reader who zooms would
 * have no page left. Their height goes with the mark, for scroll-padding. */
export function useStickyBanner(
  mainRef: RefObject<HTMLElement | null>,
  bannerRef: RefObject<HTMLElement | null>,
  on: boolean,
) {
  useLayoutEffect(() => {
    const main = mainRef.current;
    const banner = bannerRef.current;
    if (!on || !main || !banner) return;
    const mark = () => {
      // Below the banners the wrapper holds main's block padding.
      const height = banner.offsetHeight - (parseFloat(getComputedStyle(banner).paddingBlockEnd) || 0);
      main.toggleAttribute("data-psi-banner-sticky", height > 0 && height <= main.clientHeight / 2);
      main.style.setProperty("--_psi-app-shell-banner-height", `${height}px`);
    };
    mark();
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(mark);
    // The mark changes main's padding and neither box's border size, so the
    // observer does not call itself.
    observer?.observe(main, { box: "border-box" });
    observer?.observe(banner, { box: "border-box" });
    return () => {
      observer?.disconnect();
      main.removeAttribute("data-psi-banner-sticky");
      main.style.removeProperty("--_psi-app-shell-banner-height");
    };
  }, [mainRef, bannerRef, on]);
}
