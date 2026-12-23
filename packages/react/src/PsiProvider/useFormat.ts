import { createContext, useContext, useMemo } from "react";
import { formatValue } from "../format/formatValue.js";
import type { PsiFormats, ValueFormat } from "../format/formatValue.js";

export const FormatsContext = createContext<PsiFormats>({});

export interface Formatter {
  /** `formatValue` with the provider's settings: `format(row.price, { kind:
   * "rate", decimals: 5 })`. The same function until those settings change. */
  format: (value: string | number | null | undefined, format: ValueFormat) => string;
  /** The settings themselves, for a component of your own that formats. */
  formats: PsiFormats;
}

/** Numbers, money, rates and dates as text, the same in a table as in a chart
 * (D187). `PsiProvider formats` sets the locale, the time zone and the defaults
 * once. Without a provider it works with the runtime's locale. */
export function useFormat(): Formatter {
  const formats = useContext(FormatsContext);
  return useMemo(() => ({ format: (value, format) => formatValue(value, format, formats), formats }), [formats]);
}
