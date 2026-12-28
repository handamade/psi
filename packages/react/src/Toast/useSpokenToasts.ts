import { useContext, useLayoutEffect } from "react";
import type { ReactNode, RefObject } from "react";
import { topmostModal } from "../Dialog/modalStack.js";
import { AnnouncerContext } from "../internal/announcer/AnnouncerContext.js";
import { spokenText } from "../internal/announcer/spokenText.js";
import { useLiveRegions } from "../internal/announcer/useLiveRegions.js";
import type { LineOptions } from "../internal/announcer/useLiveRegions.js";
import { useLatestRef } from "../internal/focus/focusReturn.js";
import { LEAVING } from "./stack.js";

const ITEMS = "[data-psi-toast], [data-psi-announcement]";

/** What is said by itself: each toast, however deep, and anything else whole.
 * Text beside toasts in one wrapper is not an item. */
const itemsIn = (wrapper: Element): Node[] =>
  Array.from(wrapper.childNodes).flatMap((child): Node[] => {
    if (!(child instanceof Element) || child.matches(ITEMS)) return [child];
    const inside = child.querySelectorAll(ITEMS);
    return inside.length > 0 ? [...inside] : [child];
  });

const SKIP = "[data-psi-toast-dismiss]";

/** What this change put in that can be read; a removal alone is not said. */
const addedBy = (records: MutationRecord[]): Node[] =>
  records.flatMap((r) => (r.type === "characterData" ? [r.target] : [...r.addedNodes].filter((node) => spokenText(node, SKIP) !== "")));

/** D180: what ToastRegion holds, said by someone else. Under a PsiProvider,
 * always, and its wrappers are then not live. Without one, only while an open
 * modal makes the region inert, into live regions inside that dialog.
 *
 * It reads the page, not the children, so a component that renders a Toast
 * counts, and a changed text is said again, as by a live region, which does not
 * speak for a removal either. */
export function useSpokenToasts(regionRef: RefObject<HTMLElement | null>): { live: boolean; regions: ReactNode } {
  const announcer = useContext(AnnouncerContext);
  const inDialog = useLiveRegions({ page: false });

  const voice = useLatestRef({
    say: (text: string, options: LineOptions) => {
      if (announcer) return announcer.say(text, options);
      // In the open dialog the region is heard itself. D202: an app may move it
      // there after the toast was added, so the writer asks again.
      const heard = () => topmostModal()?.contains(regionRef.current) ?? false;
      if (topmostModal() && !heard()) inDialog.write(text, { ...options, unless: heard });
    },
    hush: (item: Node) => (announcer ?? inDialog).hush(item),
  });

  useLayoutEffect(() => {
    const root = regionRef.current;
    if (!root) return;
    const known = new Map<Node, string>();
    const read = (added: Node[], onNew: (item: Node, text: string, politeness: "polite" | "assertive") => void) => {
      for (const wrapper of root.children) {
        if (wrapper.hasAttribute(LEAVING)) continue; // a picture of a toast that has gone (D232)
        // ToastRegion's two wrappers: polite, then assertive.
        const politeness = wrapper === root.lastElementChild ? "assertive" : "polite";
        for (const item of itemsIn(wrapper)) {
          const text = spokenText(item, SKIP);
          if (known.get(item) === text) continue;
          known.set(item, text);
          if (text !== "" && added.some((node) => item.contains(node) || node.contains(item))) onNew(item, text, politeness);
        }
      }
    };
    // Here from the start: a live region does not say that either.
    read([], () => {});
    const observer = new MutationObserver((records) => {
      for (const item of known.keys()) {
        if (root.contains(item)) continue;
        known.delete(item);
        voice.current.hush(item);
      }
      read(addedBy(records), (source, text, politeness) => voice.current.say(text, { politeness, source }));
    });
    observer.observe(root, { childList: true, subtree: true, characterData: true });
    return () => observer.disconnect();
  }, []);

  return { live: !announcer, regions: announcer ? null : inDialog.regions };
}
