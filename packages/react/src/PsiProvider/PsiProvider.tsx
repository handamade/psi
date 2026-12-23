import { useContext, useEffect, useMemo } from "react";
import type { ReactNode } from "react";
import { FormatsContext, mergeFormats } from "./useFormat.js";
import { mergeWords, WordsContext } from "./words.js";
import type { PsiWords } from "./words.js";
import type { PsiFormats } from "../format/formatValue.js";
import { AnnouncerContext } from "../internal/announcer/AnnouncerContext.js";
import type { AnnouncerHandle } from "../internal/announcer/AnnouncerContext.js";
import { useLiveRegions } from "../internal/announcer/useLiveRegions.js";
import { useLatestRef } from "../internal/focus/focusReturn.js";
import { ToastContext } from "../Toast/useToast.js";

export interface PsiProviderProps {
  /** False: no Psi component below has a live region, toasts included, for an
   * app whose own announcer must be the only one speaking. Its lines then
   * reach you through `onAnnounce`. A component's own `announce` prop wins over
   * this one. Inside another PsiProvider, true gives this part of the page live
   * regions of its own: set it in a modal that is not Psi's `Dialog` when no Psi
   * `Dialog` is open under it, where the outer ones cannot be heard. @default true, or what the outer one says */
  announce?: boolean;
  /** Called with each line Psi says, spoken or not, and how urgent it is. Pair
   * it with `announce={false}`, or each line is said twice. The message is a
   * string, unless you gave the component a React node to say. */
  onAnnounce?: (message: ReactNode, details: { politeness: "polite" | "assertive" }) => void;
  /** Psi's fixed words, set once: `{ struck: "Nicht mehr aktuell:", Combobox: {
   * clearLabel: "Leeren" } }`. `struck` and `status` serve several components;
   * the others are by component, under the name of the prop they stand in for.
   * That prop wins, and what is left out stays English. Words with a number in
   * them are functions, so a language brings its own plural. Numbers and dates
   * are in `formats`. Keep the object the same between renders. */
  words?: PsiWords;
  /** How numbers and dates are written, set once (D187): `{ locale: "en-GB",
   * timeZone: "Europe/London", rate: { decimals: 5 } }`. It serves `useFormat`,
   * the charts and `NumberInput`'s locale; a component's own prop wins. When you
   * render on a server, set `locale`: the one it would pick is not the reader's.
   * Times are in UTC until you set a `timeZone`. Keep the object the same
   * between renders. */
  formats?: PsiFormats;
  /** The app, or the part of it that this provider answers for. */
  children?: ReactNode;
}

/** One announcer, one set of words and one way to write numbers for every Psi component below it (D180, D187). Optional: without it
 * each component speaks through a live region of its own.
 *
 * It renders two visually hidden live regions after its children. While a
 * `Dialog` is open they are inside it, because the rest of the page is inert,
 * or inside another library's native modal over it (D190).
 * `useAnnouncer()` says a line of your own. Put it outside `ToastProvider`,
 * once, around the app; one inside another adds to it. */
export function PsiProvider({ announce, onAnnounce, words, formats, children }: PsiProviderProps) {
  const outer = useContext(AnnouncerContext);
  const inToasts = useContext(ToastContext) !== null && !outer;
  const speaks = announce ?? outer?.speaks ?? true;
  const ownRegions = speaks && (announce === true || !outer?.speaks);
  const own = useLiveRegions({ page: ownRegions });
  const onAnnounceRef = useLatestRef(onAnnounce);

  useEffect(() => {
    if (!inToasts || process.env.NODE_ENV === "production") return;
    console.warn("Psi PsiProvider: put it outside ToastProvider. The toasts do not use it from here.");
  }, [inToasts]);

  const outerWords = useContext(WordsContext);
  const allWords = useMemo(() => (words ? mergeWords(outerWords, words) : outerWords), [outerWords, words]);
  const outerFormats = useContext(FormatsContext);
  const allFormats = useMemo(() => (formats ? mergeFormats(outerFormats, formats) : outerFormats), [outerFormats, formats]);

  const { write, hush } = outer && !ownRegions ? outer : own;
  const handle = useMemo<AnnouncerHandle>(() => {
    const report: AnnouncerHandle["report"] = (message, details) => (onAnnounceRef.current ?? outer?.report)?.(message, details);
    return {
      speaks,
      write,
      hush,
      report,
      say: (message, options) => {
        report(message, { politeness: options?.politeness ?? "polite" });
        if (speaks) write(message, options);
      },
    };
  }, [speaks, write, hush, outer, onAnnounceRef]);

  return (
    <AnnouncerContext.Provider value={handle}>
      <WordsContext.Provider value={allWords}>
        <FormatsContext.Provider value={allFormats}>{children}</FormatsContext.Provider>
      </WordsContext.Provider>
      {ownRegions && own.regions}
    </AnnouncerContext.Provider>
  );
}
