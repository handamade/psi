import { useEffect, useReducer, useRef } from "react";
import type { ReactNode, RefObject } from "react";
import { leavingPress, onPressEnd, watchPresses } from "./leavingPress.js";

export interface MessageLine {
  kind: "none" | "description" | "error";
  node?: ReactNode;
}

/** The message line to show: `line`, or, while a press is taking the focus out
 * of a Field, the one that was there when it began, so that nothing below moves
 * away from the pointer. A press on this Field's own control does not wait:
 * nothing there moves, and a stepper held down should show its error.
 * A description that only changes its words does not wait either. */
export function useMessageLine(line: MessageLine, messageId: string, errorRef: RefObject<HTMLElement | null>): MessageLine {
  const shown = useRef<MessageLine>(undefined);
  const [, showNow] = useReducer((n: number) => n + 1, 0);

  const before = shown.current;
  const changes = before && (before.kind !== line.kind || (line.kind === "error" && before.node !== line.node));
  const waits = changes && pressIsOutside(errorRef.current, messageId);

  useEffect(watchPresses, []);
  useEffect(() => {
    if (waits) return onPressEnd(showNow);
    shown.current = line;
  });

  return waits ? before : line;
}

/** Whether a press is leaving a Field, and began outside this one or on its
 * message line, which can hold a link. */
function pressIsOutside(error: HTMLElement | null, messageId: string): boolean {
  const from = leavingPress();
  if (!from || !error) return false;
  return !error.parentElement!.contains(from) || Boolean(document.getElementById(messageId)?.contains(from));
}
