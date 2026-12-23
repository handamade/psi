import { createContext, useContext } from "react";
import type { ReactNode } from "react";
import type { ToastPoliteness, ToastVariant } from "./Toast.js";

export interface ToastOptions {
  /** @default "neutral" */
  variant?: ToastVariant;
  /** The message body. */
  message: ReactNode;
  /** Trailing affordance — a ghost Button. Changed in 0.47.0: a toast with an
   * action stays until it is dismissed (D190); it left after 10 seconds. Psi
   * does not remove it when the action is pressed: call `dismiss(id)` in the
   * handler. */
  action?: ReactNode;
  /** How long this toast stays, in ms, or `null` for no timer (D190). It wins
   * over the variant, the action and the provider's times. Unset, those decide:
   * 5 seconds, and no timer for `danger` or a toast with an action. */
  duration?: number | null;
  /** Merges a burst (D190): a toast on screen with the same key is replaced
   * where it stands, its timer starts again, and `show()` returns its id. Put
   * the total in the message: "20 of 25 orders filled". Nothing is kept from
   * the options it was shown with. */
  key?: string;
  /** Which live wrapper speaks the toast (D83). Unset, the variant decides. */
  politeness?: ToastPoliteness;
  /** The visually hidden status word (D83): a string replaces the default,
   * `null` drops it, unset keeps it. */
  statusLabel?: string | null;
  /** The dismiss button's accessible name for this toast (D117). Unset, the
   * provider's `dismissLabel` applies, then "Dismiss notification". */
  dismissLabel?: string;
}

export interface AnnounceOptions {
  /** Which live wrapper speaks it. @default "polite" */
  politeness?: ToastPoliteness;
}

export interface ToastHandle {
  /** Show a toast; returns its id. For what the user just did or must act on,
   * not for a stream of events: those belong in a list or a log on the page. Merge a burst under
   * one `key` (D190). */
  show: (toast: ToastOptions) => string;
  /** Speak a message through the same region without showing anything (D91):
   * an Announcement in the wrapper `politeness` names. It leaves after a
   * one-second dwell, never counts against `limit`, and is not removed early
   * by a later one. Returns an id `dismiss` accepts. */
  announce: (message: ReactNode, options?: AnnounceOptions) => string;
  /** Remove one toast or announcement by id. No-op if it has already gone. */
  dismiss: (id: string) => void;
  /** Remove every queued toast and announcement. */
  clear: () => void;
}

export const ToastContext = createContext<ToastHandle | null>(null);

/** Imperative handle onto the nearest ToastProvider's queue (D65).
 *
 * Throws rather than returning a no-op when there is no provider: a silent
 * handle would make a missing provider look like a broken toast, and the
 * failure would surface far from its cause. */
export function useToast(): ToastHandle {
  const handle = useContext(ToastContext);
  if (!handle) {
    throw new Error(
      "Psi useToast: no ToastProvider found. Wrap your app (or the subtree that " +
        "raises toasts) in <ToastProvider> — it owns the queue, the auto-dismiss " +
        "timers and the single ToastRegion.",
    );
  }
  return handle;
}
