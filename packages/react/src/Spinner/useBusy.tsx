import { useId } from "react";
import { useBusyWord } from "../PsiProvider/words.js";
import { Loader } from "./Loader.js";

/** What Button and IconButton share while `busy` (D184): the loader, and a
 * description that says why the button is off. The loader holds the word, so
 * the button's own name does not change. */
export function useBusy(busy: boolean, describedBy: string | undefined, size?: number) {
  const id = useId();
  const word = useBusyWord();
  if (!busy) return { loader: null, describedBy };
  return {
    loader: <Loader size={size} id={word ? id : undefined} desc={word ?? undefined} />,
    describedBy: [word && id, describedBy].filter(Boolean).join(" ") || undefined,
  };
}
