import { createContext, useContext, useEffect, useLayoutEffect, useRef } from "react";
import type { RefObject } from "react";
import { subscribeModals } from "../Dialog/modalStack.js";
import { toastStack } from "./stack.js";
import type { ShownAt, ToastStack } from "./stack.js";

/** What ToastProvider tells its region (D232): which toasts may be covered, and
 * where to put the stack, so that the provider can open it. */
export interface Pile {
  shownAt: ShownAt;
  stack: RefObject<ToastStack | null>;
}

export const PileContext = createContext<Pile | null>(null);

/** Told by a Toast that it goes, while it is still in the page. */
export const LeaveContext = createContext<((toast: HTMLElement) => void) | null>(null);

/** Gives the region's toasts their places, their way there and their exit
 * (D232). Returns what a Toast calls as it goes. */
export function useToastStack(regionRef: RefObject<HTMLElement | null>): (toast: HTMLElement) => void {
  const pile = useContext(PileContext);
  const own = useRef<ToastStack | null>(null);
  const leave = useRef((toast: HTMLElement) => own.current?.leave(toast));

  useLayoutEffect(() => {
    const region = regionRef.current;
    if (!region) return;
    const stack = toastStack(region, (toast) => pile?.shownAt(toast));
    own.current = stack;
    if (pile) pile.stack.current = stack;
    const unsubscribe = subscribeModals(stack.arrange);
    return () => {
      unsubscribe();
      stack.stop();
      own.current = null;
      if (pile) pile.stack.current = null;
    };
  }, [regionRef, pile]);

  useLayoutEffect(() => own.current?.arrange());
  // Once more when the region is shown: until then nothing in it has a place.
  useEffect(() => own.current?.arrange(false), []);

  return leave.current;
}
