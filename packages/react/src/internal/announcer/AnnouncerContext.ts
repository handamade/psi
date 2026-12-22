import { createContext, useContext, useEffect, useRef } from "react";
import type { ReactNode } from "react";
import type { LineOptions, LineWriter, Politeness } from "./useLiveRegions.js";

/** What PsiProvider gives the components below it (D180). */
export interface AnnouncerHandle extends LineWriter {
  /** False when the app says everything itself (`announce={false}`). */
  speaks: boolean;
  /** Hand a line to the app's onAnnounce, and say nothing. */
  report: (message: ReactNode, details: { politeness: Politeness }) => void;
  /** Hand it to the app and, when `speaks`, write it to the live regions. */
  say: (message: ReactNode, options?: LineOptions) => void;
}

export const AnnouncerContext = createContext<AnnouncerHandle | null>(null);

/** How a component speaks (D180). Its own `announce` wins: with one set, or
 * with no provider, it renders its own live region or none, and `say` does
 * nothing. Otherwise its lines go to the provider and `ownRegion` is false. */
export function useVoice(announce: boolean | undefined) {
  const announcer = useContext(AnnouncerContext);
  const provider = announce === undefined ? announcer : null;
  const source = useRef<object>({}).current;
  const hush = provider?.hush;
  // As a live region of its own would: what is gone says nothing more.
  useEffect(() => () => hush?.(source), [hush, source]);
  return {
    ownRegion: provider ? false : (announce ?? true),
    /** Whether anyone hears it: its own region or the provider. */
    speaks: provider !== null || (announce ?? true),
    /** An empty line takes the last one back. */
    say: (message: ReactNode) => {
      if (message == null || message === "") provider?.hush(source);
      else provider?.say(message, { source });
    },
  };
}
