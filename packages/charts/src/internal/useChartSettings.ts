import { useFormat, usePsiWords, type PsiFormats, type PsiWords } from "@handamade/psi-react";
import { useMemo } from "react";
import { DEFAULT_PARTIAL_LABELS } from "../types";

/** The provider's formats, with a chart's own `locale` over them. */
export function useChartFormats(locale: string | undefined): PsiFormats {
  const { formats } = useFormat();
  return useMemo(() => (locale === undefined ? formats : { ...formats, locale }), [formats, locale]);
}

export type ChartWords = Required<NonNullable<PsiWords["charts"]>>;

const ENGLISH: ChartWords = {
  chartTabLabel: "Chart",
  tableTabLabel: "Table",
  emptyLabel: "No data",
  keysLabel: "Use the arrow keys to read values.",
  partialLabels: DEFAULT_PARTIAL_LABELS,
  totalLabel: "total",
  compareLabel: "vs previous period",
  otherLabel: "Other",
  candleLabels: { open: "Open", high: "High", low: "Low", close: "Close", up: "Up", down: "Down", same: "Unchanged" },
  viewLabel: (label) => `${label}: view`,
  trendLabel: ({ label, from, fromTime, to, toTime }) => `${label}, from ${from} in ${fromTime} to ${to} in ${toTime}`,
  noTrendLabel: (label) => `${label}, no data`,
  noValueLabel: (time) => `no value yet for ${time}`,
};

const given = <T extends object>(words: T | undefined) => Object.fromEntries(Object.entries(words ?? {}).filter(([, word]) => word !== undefined));

/** Rows from which one press per row is slow, and the plot's name says how to go faster (D214). */
const MANY = 100;
const MANY_KEYS = "Use the arrow keys to read values, with Shift for larger steps.";

/** A chart's words: its own props, then `PsiProvider words.charts`, then English (D187). */
export function useChartWords(own: Partial<ChartWords> = {}, rows = 0): ChartWords {
  const { charts } = usePsiWords();
  return { ...ENGLISH, ...(rows > MANY ? { keysLabel: MANY_KEYS } : {}), ...given(charts), ...given(own) };
}
