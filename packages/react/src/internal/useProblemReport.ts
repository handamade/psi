import { useEffect, useRef } from "react";

/** Why a text is what it is. A new object for each event, so that the same
 * reason twice is told from no event at all (D210). */
export interface Cause<R extends string> {
  reason: R | "set";
}

/** Calls `tell` when the problem on show changes, with the reason (D210). When no
 * text changed, a limit did: that is `"set"`, whatever happened to the text
 * before. `key` tells one problem from another; `""` is none. */
export function useProblemReport<R extends string>(key: string, causes: readonly Cause<R>[], tell: (reason: R | "set") => void) {
  const told = useRef("");
  const seen = useRef<readonly Cause<R>[]>([]);
  useEffect(() => {
    const fresh = causes.filter((cause) => !seen.current.includes(cause));
    seen.current = causes;
    if (told.current === key) return;
    told.current = key;
    // What the reader did comes before what the app answered: a limit that
    // follows an edit counts as the edit.
    tell((fresh.find(({ reason }) => reason !== "set") ?? { reason: "set" as const }).reason);
  });
}
