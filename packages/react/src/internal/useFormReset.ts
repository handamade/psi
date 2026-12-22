import { useEffect, useLayoutEffect, useRef } from "react";
import type { RefObject } from "react";

/** Runs `onReset` after the control's form has reset (D158, shared since D175).
 * `reset` fires before the form resets, so this waits one task, and does
 * nothing when a listener prevented it. Heard on the document, so the control's
 * form may change, or on the shadow root, which the event does not leave. */
export function useFormReset(
  controlRef: RefObject<HTMLInputElement | HTMLTextAreaElement | null>,
  onReset: () => void,
) {
  const latest = useRef(onReset);
  useLayoutEffect(() => {
    latest.current = onReset;
  });

  useEffect(() => {
    const control = controlRef.current;
    if (!control) return;
    const root = control.isConnected ? control.getRootNode() : control.ownerDocument;
    const timers = new Set<ReturnType<typeof setTimeout>>();
    const listen = (event: Event) => {
      if (!controlRef.current?.form || event.target !== controlRef.current.form) return;
      const timer = setTimeout(() => {
        timers.delete(timer);
        if (!event.defaultPrevented) latest.current();
      });
      timers.add(timer);
    };
    root.addEventListener("reset", listen, true);
    return () => {
      root.removeEventListener("reset", listen, true);
      timers.forEach(clearTimeout);
    };
  }, [controlRef]);
}
