import { useEffect, useReducer, useRef } from "react";
import type { ReactNode } from "react";
import { isLeaving, onPressEnd, watchPresses } from "./leavingPress.js";

export interface MessageLine {
  kind: "none" | "description" | "error";
  node?: ReactNode;
}

/** The message line to show: `line`, or, while a press takes the focus out of a
 * control in a Field, the one that was there when it began, so that nothing
 * moves away from the pointer. A description that only changes its words does
 * not wait. */
export function useMessageLine(line: MessageLine): MessageLine {
  const shown = useRef<MessageLine>(undefined);
  const [, showNow] = useReducer((n: number) => n + 1, 0);

  const before = shown.current;
  const changes = before && (before.kind !== line.kind || (line.kind === "error" && before.node !== line.node));
  const waits = changes && isLeaving();

  useEffect(watchPresses, []);
  useEffect(() => {
    if (waits) return onPressEnd(showNow);
    shown.current = line;
  });

  return waits ? before : line;
}
