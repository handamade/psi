import { useEffect, useRef } from "react";

/** Logs each distinct warning once per component, in development: live data that keeps a mistake does not repeat it, nor does StrictMode, which runs an effect twice. */
export function useDevWarnings(warnings: string[]): void {
  const logged = useRef(new Set<string>());
  const key = warnings.join("\n");
  useEffect(() => {
    if (!key || process.env.NODE_ENV === "production") return;
    for (const warning of key.split("\n")) {
      if (logged.current.has(warning)) continue;
      logged.current.add(warning);
      console.warn(warning);
    }
  }, [key]);
}
