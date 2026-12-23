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
  viewLabel: (label) => `${label}: view`,
  trendLabel: ({ label, from, fromTime, to, toTime }) => `${label}, from ${from} in ${fromTime} to ${to} in ${toTime}`,
  noTrendLabel: (label) => `${label}, no data`,
  noValueLabel: (time) => `no value yet for ${time}`,
};

const given = <T extends object>(words: T | undefined) => Object.fromEntries(Object.entries(words ?? {}).filter(([, word]) => word !== undefined));

/** A chart's words: its own props, then `PsiProvider words.charts`, then English (D187). */
export function useChartWords(own: Partial<ChartWords> = {}): ChartWords {
  const { charts } = usePsiWords();
  return { ...ENGLISH, ...given(charts), ...given(own) };
}
