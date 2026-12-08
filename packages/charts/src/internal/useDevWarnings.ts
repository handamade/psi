import { useEffect } from "react";

/** Logs each distinct set of warnings once, in development. */
export function useDevWarnings(warnings: string[]): void {
  const key = warnings.join("\n");
  useEffect(() => {
    if (!key || process.env.NODE_ENV === "production") return;
    for (const w of key.split("\n")) console.warn(w);
  }, [key]);
}
