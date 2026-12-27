import { createContext, useContext } from "react";
import type { ReactNode } from "react";

/** Psi's fixed words (D180). Under a component's name each has the name of the
 * prop it stands in for. All are optional: what is left out stays English, or
 * takes the outer provider's word. */
export interface PsiWords {
  /** Work in progress (D184): the description of a busy `Button` or
   * `IconButton`, and the hidden text of a `Spinner` without one. null drops the
   * description. @default "In progress" */
  busy?: string | null;
  /** Hidden, before struck text: `Tag`, `StatusTag`, `Text`,
   * `DescriptionItem` and `TableCell`. null leaves it out. @default "No longer current:" */
  struck?: string | null;
  /** The hidden status word of `Toast`, `Banner` and `InlineAlert`. null leaves
   * one out. @default "Success:", "Warning:", "Error:" */
  status?: { success?: string | null; warning?: string | null; danger?: string | null };
  /** `@handamade/psi-charts`: every chart, its table and its switch (D187).
   * `otherLabel` names the `other` column when `labels` does not. `viewLabel`
   * names the switch, and the last three are what a `Sparkline` says. Those four
   * have no prop. */
  charts?: {
    chartTabLabel?: string;
    tableTabLabel?: string;
    emptyLabel?: string;
    keysLabel?: string;
    partialLabels?: { current: string; other: string };
    totalLabel?: string;
    compareLabel?: string;
    otherLabel?: string;
    /** What a `CandlestickChart` calls its four prices, a rise, a fall and neither. */
    candleLabels?: { open: string; high: string; low: string; close: string; up: string; down: string; same: string };
    viewLabel?: (label: string) => string;
    trendLabel?: (trend: { label: string; from: string; fromTime: string; to: string; toTime: string }) => string;
    noTrendLabel?: (label: string) => string;
    noValueLabel?: (time: string) => string;
  };
  /** `closeSidebarLabel`: the scrim beside a sidebar that lies over the page
   * (D188), which is a button; it has no prop. `headerLabel`, `sidebarLabel`:
   * what F6 says at those two stops (D207).
   * @default "Close sidebar", "Header", "Sidebar" */
  AppShell?: { closeSidebarLabel?: string; headerLabel?: string; sidebarLabel?: string };
  Banner?: { dismissLabel?: string };
  Breadcrumb?: { "aria-label"?: string; moreLabel?: (hidden: number) => string };
  /** Also the month buttons of `DatePicker` and `DateRangePicker` (D203). */
  Calendar?: { previousLabel?: string; nextLabel?: string };
  Combobox?: {
    clearLabel?: string;
    toggleLabel?: string;
    removeLabel?: (label: string) => string;
    emptyMessage?: ReactNode;
    noOptionsMessage?: ReactNode;
    loadingMessage?: ReactNode;
    resultsLabel?: (count: number) => string;
  };
  CopyButton?: { label?: string };
  CursorPagination?: { previousLabel?: string; nextLabel?: string; pageMessage?: (page: number) => string; "aria-label"?: string };
  DatePicker?: { openLabel?: string; clearLabel?: string; timeLabel?: string; doneLabel?: string };
  DateRangePicker?: {
    openLabel?: string;
    clearLabel?: string;
    startLabel?: string;
    endLabel?: string;
    startHint?: string;
    endHint?: string;
    startTimeLabel?: string;
    endTimeLabel?: string;
    doneLabel?: string;
  };
  Dialog?: { dismissLabel?: string };
  FileInput?: { chooseText?: string; changeText?: string; emptyText?: string };
  Input?: { clearLabel?: string; showPasswordLabel?: string; hidePasswordLabel?: string };
  LongList?: { moreLabel?: (hidden: number) => string; lessLabel?: string };
  Meter?: { valueText?: (value: number, max: number) => string };
  Pagination?: {
    previousLabel?: string;
    nextLabel?: string;
    pageMessage?: (page: number, pageCount: number) => string;
    rangeLabel?: (range: { from: string; to: string; total: string; itemCount: number }) => string;
    firstLabel?: string;
    lastLabel?: string;
    goToLabel?: string;
    goToSubmitLabel?: string;
    "aria-label"?: string;
  };
  /** What a screen reader hears after a price, and instead of a missing one
   * (D223). They have no props.
   * @default "up", "down", "out of date", "No price" */
  Price?: { upLabel?: string; downLabel?: string; staleLabel?: string; missingLabel?: string };
  Select?: { loadingMessage?: string; loadedMessage?: string };
  /** `valueText`: the divider's value, as the prop (D192). `collapsedText`: the
   * word while a pane is collapsed, which comes before `valueText`. It has no
   * prop. @default "55%", "Collapsed" */
  Split?: { collapsedText?: string; valueText?: (size: number, collapsed: "first" | "second" | null) => string };
  Table?: {
    selectAllLabel?: string;
    selectRowLabel?: string;
    expandAllLabel?: string;
    expandRowLabel?: string;
    sortOrderLabel?: (position: number, count: number, direction: "asc" | "desc") => string;
    /** `TableGroupRow`'s. */
    countLabel?: (count: number, text: string) => string;
    /** The start of the name of a column's width handle (D222), before the column's
     * header: "Resize Amount". These three have no props. @default "Resize" */
    resizeLabel?: string;
    /** The handle's value. @default (width) => `${width} pixels` */
    columnWidthLabel?: (width: number) => string;
    /** What a screen reader hears once a column has moved.
     * @default (column, position, count) => `${column}, column ${position} of ${count}` */
    columnMovedLabel?: (column: string, position: number, count: number) => string;
  };
  /** `removeLabel`: the dismiss button's word, before the tag's own text. The
   * prop `dismissLabel` replaces both. @default "Remove" */
  Tag?: { removeLabel?: string };
  Textarea?: { counterLabel?: (length: number, maxLength: number) => string };
  Toast?: { dismissLabel?: string };
  ToastRegion?: { "aria-label"?: string };
}

export const WordsContext = createContext<PsiWords>({});

const NONE = {};

/** The words `PsiProvider` was given, merged with an outer one's (D187); empty
 * without one. For a component of your own, or a package of them, that has a
 * fixed word to take from the app. */
export function usePsiWords(): PsiWords {
  return useContext(WordsContext);
}

/** One component's words from the provider; empty without one. */
export function useWords<K extends Exclude<keyof PsiWords, "struck" | "status" | "busy">>(component: K): NonNullable<PsiWords[K]> {
  return useContext(WordsContext)[component] ?? (NONE as NonNullable<PsiWords[K]>);
}

/** The hidden word before struck text: the prop, the provider's, English. */
export function useStruckWord(struckLabel: string | null | undefined): string | null {
  const { struck } = useContext(WordsContext);
  if (struckLabel !== undefined) return struckLabel;
  return struck === undefined ? "No longer current:" : struck;
}

export const BUSY_WORD = "In progress";

/** The word for work in progress: the provider's, or English. */
export function useBusyWord(): string | null {
  const { busy } = useContext(WordsContext);
  return busy === undefined ? BUSY_WORD : busy;
}

/** `inner` over `outer`, one component at a time; undefined replaces nothing. */
export function mergeWords<W extends object>(outer: W, inner: W): W {
  const lay = <T extends object>(under: T, over: T): T =>
    ({ ...under, ...Object.fromEntries(Object.entries(over).filter(([, word]) => word !== undefined)) });
  const merged = lay(outer, inner) as Record<string, unknown>;
  for (const [name, words] of Object.entries(merged)) {
    const under = (outer as Record<string, unknown>)[name];
    if (words && typeof words === "object" && under && typeof under === "object") merged[name] = lay(under, words);
  }
  return merged as W;
}
