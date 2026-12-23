import { createContext, useContext, useMemo } from "react";
import { formatValue } from "../format/formatValue.js";
import type { PsiFormats, ValueFormat } from "../format/formatValue.js";
import { mergeWords } from "./words.js";

export const FormatsContext = createContext<PsiFormats>({});

/** An inner provider's formats over an outer one's (D187). Decimals belong to the notation they were set with, so a new notation leaves the outer's behind. */
export function mergeFormats(outer: PsiFormats, inner: PsiFormats): PsiFormats {
  const merged = mergeWords(outer, inner);
  for (const kind of ["money", "count", "rate", "percent"] as const) {
    const notation = inner[kind]?.notation;
    if (!notation || notation === (outer[kind]?.notation ?? "standard")) continue;
    merged[kind] = { ...merged[kind], decimals: inner[kind]?.decimals };
  }
  return merged;
}

export interface Formatter {
  /** `formatValue` with the provider's settings: `format(row.price, { kind:
   * "rate", decimals: 5 })`. The same function until those settings change. */
  format: (value: string | number | null | undefined, format: ValueFormat) => string;
  /** The settings themselves, for a component of your own that formats. */
  formats: PsiFormats;
}

/** Numbers, money, rates and dates as text, the same in a table as in a chart
 * (D187). `PsiProvider formats` sets the locale, the time zone and the defaults
 * once. Without a provider it works with the runtime's locale.
 *
 * Outside a component use `formatValue(value, format, locale)`, which writes the
 * same text. `parseTime(value, format)` reads a time the same way, for placing
 * one of your own. */
export function useFormat(): Formatter {
  const formats = useContext(FormatsContext);
  return useMemo(() => ({ format: (value, format) => formatValue(value, format, formats), formats }), [formats]);
}
