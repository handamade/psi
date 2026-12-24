import { useEffect, useRef, useState } from "react";
import type { FocusEvent } from "react";

/** Which of a pager's buttons asked for the page that is loading (D200): that
 * one shows the loader. The app may set `busy` with the page or a render later,
 * from an effect, so the press is kept until the loading it started has ended.
 * Not busy, it is dropped when some other page comes, or when focus leaves the
 * pager, so a later load of the app's own puts no loader on an old press.
 *
 * `pressed` is null unless `busy`. */
export function usePressedPager<K extends string>(busy: boolean, page: number | undefined) {
  const [pressed, setPressed] = useState<{ key: K; target?: number; from?: number } | null>(null);
  const wasBusy = useRef(busy);
  useEffect(() => {
    const ended = wasBusy.current && !busy;
    wasBusy.current = busy;
    if (busy) return;
    setPressed((now) => (now && (ended || (now.target !== undefined && page !== now.target && page !== now.from)) ? null : now));
  }, [busy, page]);
  return {
    pressed: busy ? (pressed?.key ?? null) : null,
    press: (key: K, target?: number) => setPressed({ key, target, from: page }),
    onBlur: (event: FocusEvent<HTMLElement>) => {
      if (!busy && !event.currentTarget.contains(event.relatedTarget)) setPressed(null);
    },
  };
}
