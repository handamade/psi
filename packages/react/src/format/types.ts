export type ValueKind = "label" | "time" | "money" | "count" | "rate" | "percent";
export type TimeGrain = "second" | "minute" | "hour" | "day" | "week" | "month" | "year";
export type NumberNotation = "standard" | "compact" | "short";

/** How a value is written (D187). A chart's `Column` is one, with a key. */
export interface ValueFormat {
  /** `money` is in integer minor units, `percent` in points (12.5 is 12.5%).
   * `rate` is a number with set places, such as an exchange rate. */
  kind: ValueKind;
  /** ISO 4217 code. Required for "money": Psi does not guess a currency. */
  currency?: string;
  /** Decimal places: a number, or `[least, most]`. Unset: money has its
   * currency's, a count up to 3, a rate 4 and a percent 1. */
  decimals?: number | readonly [number, number];
  /** For large numbers. `compact` is the locale's own ("€1.3m", "1,3 Mio. €").
   * `short` is the shorthand traders write ("+5.00m", "250k"). It has no places
   * for thousands and two above. @default "standard" */
  notation?: NumberNotation;
  /** Always show + or −, and neither on zero (a change). */
  signed?: boolean;
  /** For "time". Unset: what the value itself is written to. */
  grain?: TimeGrain;
  /** For "time", an IANA name such as "Europe/London". It moves only a value
   * that names an instant: one with `Z` or an offset, or milliseconds since
   * 1970. Unset: `PsiProvider`'s, then UTC. */
  timeZone?: string;
  /** For "time": the zone's short name after a time within a day, as in "2 Mar
   * 2026, 14:05 GMT" (D224). It is the zone that places the time: `timeZone`,
   * then `PsiProvider`'s, then UTC, and it changes with the clock: BST in
   * summer. A date gets none, nor does a clock time without an offset. */
  showTimeZone?: boolean;
}

/** What `PsiProvider formats` sets for every number and date below it (D187). */
export interface PsiFormats {
  /** Language tag, such as "en-GB". Unset: the runtime's, which on a server is
   * not the reader's. */
  locale?: string;
  /** IANA name, for times with no `timeZone` of their own. @default "UTC" */
  timeZone?: string;
  /** What `notation="short"` writes. @default { thousand: "k", million: "m", billion: "bn" } */
  shortUnits?: { thousand?: string; million?: string; billion?: string };
  /** For `Calendar`, `DatePicker` and `DateRangePicker` (D203). `format` is how a
   * date is typed and shown in the field, `"dd/MM/yyyy"`, in place of the
   * locale's. `firstDayOfWeek` is 0 for Sunday, 1 for Monday, to 6. */
  dates?: { format?: string; firstDayOfWeek?: 0 | 1 | 2 | 3 | 4 | 5 | 6 };
  /** The default `decimals` and `notation` of money; a format's own win. The
   * decimals go with this notation only. */
  money?: Pick<ValueFormat, "decimals" | "notation">;
  /** The same for a count. */
  count?: Pick<ValueFormat, "decimals" | "notation">;
  /** The same for a rate: `{ decimals: 5 }`. */
  rate?: Pick<ValueFormat, "decimals" | "notation">;
  /** The same for a percent. */
  percent?: Pick<ValueFormat, "decimals" | "notation">;
}
