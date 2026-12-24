import { useEffect, useRef, useState } from "react";
import type { FocusEvent } from "react";

/** Which of a pager's buttons asked for the page that is loading (D200): that
 * one shows the loader. The app may set `busy` with the page or a render later,
 * from an effect, so the press is kept for that render. After it, a page that
 * came with no `busy` needed no loading, and the press is dropped, as it is when
 * loading ends or focus leaves the pager: a later load of the app's own puts no
 * loader on an old press.
 *
 * `pressed` is null unless `busy`. */
export function usePressedPager<K extends string>(busy: boolean, page: number | undefined) {
  const [pressed, setPressed] = useState<{ key: K; from?: number; came?: boolean } | null>(null);
  const wasBusy = useRef(busy);
  useEffect(() => {
    const ended = wasBusy.current && !busy;
    wasBusy.current = busy;
    if (busy || !pressed) return;
    if (ended || pressed.came) setPressed(null);
    else if (page !== pressed.from) setPressed({ ...pressed, came: true });
  }, [busy, page, pressed]);
  return {
    pressed: busy ? (pressed?.key ?? null) : null,
    press: (key: K) => setPressed({ key, from: page }),
    onBlur: (event: FocusEvent<HTMLElement>) => {
      if (!busy && !event.currentTarget.contains(event.relatedTarget)) setPressed(null);
    },
  };
}
