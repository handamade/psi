import { useContext, useLayoutEffect, useSyncExternalStore } from "react";
import type { ReactNode } from "react";
import { createPortal } from "react-dom";
import styles from "./app-shell.module.css";
import { AppShellBannerContext, isNothing } from "./AppShellBannerContext.js";

export interface AppShellBannerProps {
  /** One `Banner`, or several. `null`, `undefined`, a boolean or an empty
   * string takes no space, so `{stale && <Banner …/>}` is enough. */
  children?: ReactNode;
}

const never = () => () => {};

/** A page's own banner, shown in the banner slot of the `AppShell` above it
 * (D185). Render it anywhere in the page: its content appears edge to edge
 * above the page, and leaves when the page does.
 *
 * For a banner that belongs to the app rather than to a page, use the shell's
 * `banner` prop. Both can be there at once: the `banner` prop's come first,
 * then each `AppShellBanner` in the order its content appeared.
 * `--psi-app-shell-banner-gap` spaces them.
 *
 * It is in the slot before the browser paints, so nothing flashes or moves. A
 * server cannot fill an element it has already sent, so in server-rendered HTML
 * the banner stands where you render it: make it the first thing in the page
 * and it does not move when React takes over. Under `pageMaxWidth` it is as wide
 * as the page until then. State inside it starts again at
 * that moment, and focus inside it is lost, so keep state you need outside it.
 * State inside it also starts again when the page around it suspends.
 *
 * Outside an `AppShell` it renders its content in place. It announces nothing:
 * for that use `Announcement` or `useAnnouncer`. */
export function AppShellBanner({ children }: AppShellBannerProps) {
  const slot = useContext(AppShellBannerContext);
  // False on the server and while React takes over its HTML, true after.
  const onClient = useSyncExternalStore(never, () => true, () => false);
  const shown = !isNothing(children);
  const register = slot?.register;
  // A layout effect: the shell renders its wrapper, and this its content, in
  // the same task, before the browser paints.
  useLayoutEffect(() => {
    if (shown && onClient && register) return register();
  }, [shown, onClient, register]);

  if (!shown) return null;
  if (!slot) return <>{children}</>;
  if (!onClient) return <div className={styles.bannerInPlace}>{children}</div>;
  return slot.target && createPortal(children, slot.target);
}
