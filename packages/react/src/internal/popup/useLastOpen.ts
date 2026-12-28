import { useLayoutEffect, useRef } from "react";
import type { ReactNode } from "react";

/** Where a closed popup is still drawn while it fades: popup.module.css asks the
 * same of the browser. Not in jsdom, which has no popovers and supports any CSS. */
const canFade = () =>
  typeof HTMLElement.prototype.showPopover === "function" && CSS.supports("overlay", "auto") && CSS.supports("interactivity", "inert");

/** What a popup draws: `content`, and once it is closed what it drew last, so that a
 * list that was filtered does not fill up again, or a calendar forget its first day,
 * while it fades (D231). It stays so until the popup opens. A browser that takes a
 * closed popup away at once gets `content` always. */
export function useLastOpen(open: boolean, content: ReactNode): ReactNode {
  const last = useRef<{ content: ReactNode } | null>(null);
  useLayoutEffect(() => {
    if (open && canFade()) last.current = { content };
  });
  return !open && last.current ? last.current.content : content;
}
