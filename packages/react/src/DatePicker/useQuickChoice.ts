import { useState } from "react";

/** The quick choice whose value the field holds (D226), by its place, or -1. The
 * one pressed last comes first: one made from the clock, such as "Last hour", never
 * has its value again. It ends when the value or the day changes. */
export function useQuickChoice(options: {
  /** The names of the choices. */
  labels: readonly string[];
  /** What the field holds, as text; null when it cannot be read. */
  held: string | null;
  today: string;
  /** What a choice would set now, as `held` is written; null for what is no date. */
  valueOf: (index: number) => string | null;
}): { chosen: number; press: (index: number, value: string) => void } {
  const { labels, held, today, valueOf } = options;
  const [pressed, setPressed] = useState<{ label: string; value: string; today: string } | null>(null);
  const isHeld = (_: string, index: number) => {
    // Until now it ran at a press alone, and may not be ready for this.
    try {
      return valueOf(index) === held;
    } catch {
      return false;
    }
  };
  const last = pressed !== null && pressed.value === held && pressed.today === today ? labels.indexOf(pressed.label) : -1;
  return {
    chosen: last !== -1 ? last : held === null ? -1 : labels.findIndex(isHeld),
    press: (index, value) => setPressed({ label: labels[index]!, value, today }),
  };
}
