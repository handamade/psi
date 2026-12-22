import { useContext, useLayoutEffect } from "react";
import type { ReactNode, RefObject } from "react";
import { topmostOpenModal } from "../Dialog/modalStack.js";
import { AnnouncerContext } from "../internal/announcer/AnnouncerContext.js";
import { spokenText } from "../internal/announcer/spokenText.js";
import { useLiveRegions } from "../internal/announcer/useLiveRegions.js";
import type { LineOptions } from "../internal/announcer/useLiveRegions.js";
import { useLatestRef } from "../internal/focus/focusReturn.js";

/** D180: what ToastRegion holds, said by someone else. Under a PsiProvider,
 * always, and its wrappers are then not live. Without one, only while an open
 * modal makes the region inert, into live regions inside that dialog.
 *
 * It reads the page, not the children, so a component that renders a Toast
 * counts, and a changed text is said again, as by a live region. */
export function useSpokenToasts(regionRef: RefObject<HTMLElement | null>): { live: boolean; regions: ReactNode } {
  const announcer = useContext(AnnouncerContext);
  const inDialog = useLiveRegions({ page: false });

  const voice = useLatestRef({
    say: (text: string, options: LineOptions) => {
      if (announcer) return announcer.say(text, options);
      const modal = topmostOpenModal();
      if (modal && !modal.contains(regionRef.current)) inDialog.write(text, options);
    },
    hush: (item: Element) => (announcer ?? inDialog).hush(item),
  });

  useLayoutEffect(() => {
    const root = regionRef.current;
    if (!root) return;
    const known = new Map<Element, string>();
    const read = (onNew: (item: Element, text: string, politeness: "polite" | "assertive") => void) => {
      for (const wrapper of root.children) {
        // ToastRegion's two wrappers: polite, then assertive.
        const politeness = wrapper === root.lastElementChild ? "assertive" : "polite";
        for (const item of wrapper.children) {
          const text = spokenText(item, "[data-psi-toast-dismiss]");
          if (known.get(item) === text) continue;
          known.set(item, text);
          if (text !== "") onNew(item, text, politeness);
        }
      }
    };
    // Here from the start: a live region does not say that either.
    read(() => {});
    const observer = new MutationObserver(() => {
      for (const item of known.keys()) {
        if (root.contains(item)) continue;
        known.delete(item);
        voice.current.hush(item);
      }
      read((source, text, politeness) => voice.current.say(text, { politeness, source }));
    });
    observer.observe(root, { childList: true, subtree: true, characterData: true });
    return () => observer.disconnect();
  }, []);

  return { live: !announcer, regions: announcer ? null : inDialog.regions };
}
