import { useEffect, useState } from "react";

/** The href of a link that a press can turn off (D179, D184). A blocked link
 * has none, but it loses it one task late: the browser follows a link after
 * React has rendered what `onClick` set, so dropping the href at once would
 * cancel the press that set it. `blockPress` guards the time between. */
export function useLinkHref(href: string | undefined, blocked: boolean): string | undefined {
  const [dropped, setDropped] = useState(blocked);
  const waiting = href !== undefined && blocked && !dropped;
  if (!blocked && dropped) setDropped(false);
  useEffect(() => {
    if (!waiting) return;
    const timer = setTimeout(() => setDropped(true));
    return () => clearTimeout(timer);
  }, [waiting]);
  return blocked && dropped ? undefined : href;
}
