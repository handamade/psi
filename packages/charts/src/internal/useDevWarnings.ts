import { useEffect, useRef } from "react";

/** A warning, or one whose text changes with the data and is said once for all of them. */
export type DevWarning = string | { once: string; text: string };

/** Logs each warning once per component, in development: live data that keeps a mistake does not repeat it, nor does StrictMode, which runs an effect twice. */
export function useDevWarnings(warnings: DevWarning[]): void {
  const logged = useRef(new Set<string>());
  useEffect(() => {
    if (process.env.NODE_ENV === "production") return;
    for (const warning of warnings) {
      const { once, text } = typeof warning === "string" ? { once: warning, text: warning } : warning;
      if (logged.current.has(once)) continue;
      logged.current.add(once);
      console.warn(text);
    }
  });
}
