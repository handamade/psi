import { Children, createContext } from "react";
import type { ReactNode } from "react";

/** How an `AppShellBanner` reaches the shell above it (D185). */
export interface AppShellBannerSlot {
  /** The element in the banner wrapper that parts render into; null until a
   * part has asked for it. */
  target: HTMLElement | null;
  /** Asks for the slot. Returns the function that gives it back. */
  register: () => () => void;
}

export const AppShellBannerContext = createContext<AppShellBannerSlot | null>(null);

/** Whether React renders nothing for this value itself: null, undefined, a
 * boolean, an empty string, or an array of only those. An element whose
 * component returns null is not known here. */
export const isNothing = (node: ReactNode): boolean => Children.toArray(node).every((child) => child === "");
