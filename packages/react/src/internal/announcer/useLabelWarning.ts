import { useEffect, useRef } from "react";
import type { RefObject } from "react";

/** D180: what a control renders beside itself, live text or buttons, joins the
 * name when a hand-written `<label>` goes around it. Development only. */
export function useLabelWarning(component: string, ref: RefObject<Element | null>, joins: boolean): void {
  const warned = useRef(false);
  useEffect(() => {
    if (process.env.NODE_ENV === "production" || !joins || warned.current || !ref.current?.closest("label")) return;
    warned.current = true;
    console.warn(
      `Psi ${component}: it is inside a <label>, so its buttons and live text join its accessible name. ` +
        "Use a Field, or a <label htmlFor> beside it.",
    );
  }, [component, joins]);
}
