import { useContext, useMemo } from "react";
import type { ReactNode } from "react";
import { AnnouncerContext } from "../internal/announcer/AnnouncerContext.js";
import { ToastContext } from "../Toast/useToast.js";

export interface AnnouncerOptions {
  /** `"assertive"` interrupts what is being read. @default "polite" */
  politeness?: "polite" | "assertive";
}

export interface Announcer {
  /** Say something to a screen reader and show nothing (D180): "Pair moved to
   * column 2 of 11". It is heard inside an open Dialog too. With the
   * provider's `announce={false}` it goes to `onAnnounce` instead. */
  announce: (message: ReactNode, options?: AnnouncerOptions) => void;
}

/** The announcer of the nearest PsiProvider; it needs no toasts (D180). With a
 * ToastProvider alone it speaks through the toasts' region. Throws with
 * neither, as useToast does: a silent handle would hide the mistake. */
export function useAnnouncer(): Announcer {
  const announcer = useContext(AnnouncerContext);
  const toast = useContext(ToastContext);
  const say = announcer?.say ?? toast?.announce;
  if (!say) {
    throw new Error("Psi useAnnouncer: no PsiProvider found. Wrap your app in <PsiProvider>; it renders the live regions.");
  }
  return useMemo(
    () => ({ announce: (message, options) => void say(message, { politeness: options?.politeness }) }),
    [say],
  );
}
