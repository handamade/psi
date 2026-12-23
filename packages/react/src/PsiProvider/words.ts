import { createContext, useContext } from "react";
import type { ReactNode } from "react";

/** Psi's fixed words (D180). Under a component's name each has the name of the
 * prop it stands in for. All are optional: what is left out stays English, or
 * takes the outer provider's word. */
export interface PsiWords {
  /** Hidden, before struck text: `Tag`, `StatusTag`, `Text` and
   * `DescriptionItem`. null leaves it out. @default "No longer current:" */
  struck?: string | null;
  /** The hidden status word of `Toast`, `Banner` and `InlineAlert`. null leaves
   * one out. @default "Success:", "Warning:", "Error:" */
  status?: { success?: string | null; warning?: string | null; danger?: string | null };
  Banner?: { dismissLabel?: string };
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
  Dialog?: { dismissLabel?: string };
  FileInput?: { chooseText?: string; changeText?: string; emptyText?: string };
  LongList?: { moreLabel?: (hidden: number) => string; lessLabel?: string };
  Meter?: { valueText?: (value: number, max: number) => string };
  Pagination?: {
    previousLabel?: string;
    nextLabel?: string;
    pageMessage?: (page: number, pageCount: number) => string;
    "aria-label"?: string;
  };
  Select?: { loadingMessage?: string; loadedMessage?: string };
  /** `collapsedText`: the divider's value while a pane is collapsed. It has no
   * prop. @default "Collapsed" */
  Split?: { collapsedText?: string };
  Table?: { selectAllLabel?: string; selectRowLabel?: string };
  /** `removeLabel`: the dismiss button's word, before the tag's own text. The
   * prop `dismissLabel` replaces both. @default "Remove" */
  Tag?: { removeLabel?: string };
  Textarea?: { counterLabel?: (length: number, maxLength: number) => string };
  Toast?: { dismissLabel?: string };
  ToastRegion?: { "aria-label"?: string };
}

export const WordsContext = createContext<PsiWords>({});

const NONE = {};

/** One component's words from the provider; empty without one. */
export function useWords<K extends Exclude<keyof PsiWords, "struck" | "status">>(component: K): NonNullable<PsiWords[K]> {
  return useContext(WordsContext)[component] ?? (NONE as NonNullable<PsiWords[K]>);
}

/** The hidden word before struck text: the prop, the provider's, English. */
export function useStruckWord(struckLabel: string | null | undefined): string | null {
  const { struck } = useContext(WordsContext);
  if (struckLabel !== undefined) return struckLabel;
  return struck === undefined ? "No longer current:" : struck;
}

/** `inner` over `outer`, one component at a time; undefined replaces nothing. */
export function mergeWords(outer: PsiWords, inner: PsiWords): PsiWords {
  const lay = <T extends object>(under: T, over: T): T =>
    ({ ...under, ...Object.fromEntries(Object.entries(over).filter(([, word]) => word !== undefined)) });
  const merged = lay(outer, inner) as Record<string, unknown>;
  for (const [name, words] of Object.entries(merged)) {
    const under = (outer as Record<string, unknown>)[name];
    if (words && typeof words === "object" && under && typeof under === "object") merged[name] = lay(under, words);
  }
  return merged as PsiWords;
}
