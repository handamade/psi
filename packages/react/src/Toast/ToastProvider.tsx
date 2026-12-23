import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import type { HTMLAttributes, ReactNode, Ref } from "react";
import { Announcement } from "./Announcement.js";
import { Toast } from "./Toast.js";
import type { ToastPoliteness, ToastVariant } from "./Toast.js";
import { ToastRegion } from "./ToastRegion.js";
import type { ToastFocusReturnReason, ToastPlacement } from "./ToastRegion.js";
import type { FocusReturnEvent } from "../internal/focus/focusReturn.js";
import { ToastContext } from "./useToast.js";
import type { AnnounceOptions, ToastHandle, ToastOptions } from "./useToast.js";

/** How long an announcement stays in its live wrapper, in ms (D91). Long
 * enough for a screen reader to start speaking a node that was added; short
 * enough that the wrapper does not accumulate stale text. The portal ran the
 * same value before Psi owned it. */
const ANNOUNCEMENT_DWELL = 1000;

/** The longest wait setTimeout can count, in ms. Anything longer fires at once. */
const LONGEST_TIMER = 2 ** 31 - 1;

/** What the browser would draw a focus ring for: focus from the keyboard, or in
 * a text field. A click on a toast's text focuses the region (D136), and is not. */
function showsRing(el: Element): boolean {
  try {
    return el.matches(":focus-visible");
  } catch {
    return true; // a test DOM without the selector
  }
}

/** Everything but the provider's own props is forwarded to its ToastRegion
 * (D91) — the same surface ToastRegion takes, so `aria-label`, `ref`,
 * `className` and `data-*` attributes land on the region element. */
export interface ToastProviderProps extends Omit<HTMLAttributes<HTMLDivElement>, "children"> {
  /** Toasts on screen at once; past it the oldest one with a timer leaves.
   * Changed in 0.47.0: a toast with no timer is never pushed out, and such
   * toasts can take the stack past the limit (D190). Merge repeats with
   * `show({ key })`. @default 3 */
  limit?: number;
  /** How long a toast stays, in ms; `null` for no timer. For toasts that are
   * not `danger` and have no action. @default 5000 */
  duration?: number | null;
  /** How long a toast with an action stays, in ms; `null` for no timer.
   * Changed in 0.47.0: it stays until it is dismissed (D190). Pass 10000 for
   * the old time. @default null */
  actionDuration?: number | null;
  /** How long a `danger` toast stays, in ms; `null` for no timer (D190). One
   * that also has an action takes the longer of the two times. Changed in
   * 0.47.0: it stays until it is dismissed. Pass 5000 for the old time.
   * @default null */
  dangerDuration?: number | null;
  /** Corner the stack occupies. @default "bottom-end" */
  placement?: ToastPlacement;
  /** Forwarded to ToastRegion: called when the toast that held focus is
   * removed and Psi is about to hand focus on (D147). See the Focus guide. */
  onFocusReturn?: (event: FocusReturnEvent<ToastFocusReturnReason>) => void;
  /** The dismiss button's accessible name on every queued toast (D117) — pass
   * the translated string. A toast's own `dismissLabel` from `show()` wins.
   * Read at render, so changing it renames toasts already on screen. Unset, the
   * toast's default applies. @default "Dismiss notification" */
  dismissLabel?: string;
  /** The subtree that may call `useToast()`. The region is rendered alongside it. */
  children: ReactNode;
  /** Accessible name for the region landmark, forwarded to ToastRegion.
   * @default "Notifications" */
  "aria-label"?: string;
  /** Forwarded to the region element. */
  className?: string;
  /** Forwarded ref to the region element. */
  ref?: Ref<HTMLDivElement>;
}

interface QueuedToast {
  id: string;
  key?: string;
  variant: ToastVariant;
  message: ReactNode;
  action?: ReactNode;
  politeness?: ToastPoliteness;
  /** Left undefined when show() did not pass one, so Toast keeps its default. */
  statusLabel?: string | null;
  /** Left undefined when show() did not pass one, so the provider's applies. */
  dismissLabel?: string;
  /** Whether it leaves by itself, decided at show() time. */
  timed: boolean;
}

/** Speech only: rendered as an Announcement, never counted against `limit`. */
interface QueuedAnnouncement {
  id: string;
  message: ReactNode;
  politeness: ToastPoliteness;
}

interface TimerState {
  handle: ReturnType<typeof setTimeout> | undefined;
  /** ms still owed when the timer was last armed. */
  remaining: number;
  /** Date.now() when it was armed, or undefined while paused. */
  startedAt: number | undefined;
}

/** Owns the toast queue, its auto-dismiss timers, and the single ToastRegion
 * (D65).
 *
 * This is the library's one stateful container, and the exception is
 * deliberately narrow. D50 and D53 rejected internal state for Dialog and Menu
 * because the consumer already owned the state that decided visibility — a
 * menu is open because a user clicked a trigger the consumer rendered. A toast
 * has no such owner: it is created by an outcome, not by a UI state, and it
 * disappears on a timer nobody is watching. The rule that survives is the
 * useful half — presentational components stay controlled (`Toast` still holds
 * nothing), a stateful container may exist when the state has no natural
 * owner, and it must be opt-in.
 *
 * **What needs an answer waits for it.** Changed in 0.47.0: a `danger` toast,
 * and one with an action, stays until it is dismissed (D190). They left after 5
 * and 10 seconds: `actionDuration={10000} dangerDuration={5000}` brings that
 * back. Every toast has a dismiss button.
 *
 * The other timers pause while the pointer is over a toast and while keyboard
 * focus is in the stack, each by itself (WCAG 2.2.1, D190), and resume with the
 * time *remaining* rather than a fresh full duration: restarting would let a
 * user hold a toast open indefinitely by jiggling the mouse.
 *
 * **A burst** (D190): `show({ key })` replaces the toast with that key in place.
 * Past `limit` the oldest toasts with a timer leave. Those that stay do not,
 * because nobody may have read them, and a stack taller than the window scrolls.
 *
 * **Announcements share the queue, not the limit (D91).** `announce()` adds a
 * speech-only Announcement to the same region — never a live region of its
 * own — and it leaves after a one-second dwell. A later announcement does not
 * remove an earlier one early: removing a node just after it was added can cut
 * its speech, and with non-atomic wrappers (D90) each added node is spoken on
 * its own. Announcements live in their own list, so they never evict a visible
 * toast; their timers live in the same map, so `dismiss`, `clear()` and
 * unmount dispose them as they do a toast's, and they pause with the region.
 *
 * Remaining props go to the ToastRegion (D91): its `aria-label`, a `ref` to the
 * region element, a `className`, and `data-*` attributes such as
 * `data-react-aria-top-layer`. */
export function ToastProvider({
  limit = 3,
  duration = 5000,
  actionDuration = null,
  dangerDuration = null,
  placement = "bottom-end",
  dismissLabel,
  children,
  ...regionProps
}: ToastProviderProps) {
  const [toasts, setToasts] = useState<QueuedToast[]>([]);
  const [announcements, setAnnouncements] = useState<QueuedAnnouncement[]>([]);
  const timers = useRef(new Map<string, TimerState>());
  /** The toasts as of the last call, so that two calls in one tick see each
   * other; `toasts` is what is rendered. */
  const queue = useRef<QueuedToast[]>([]);
  const stack = useRef<HTMLDivElement>(null);
  const pausedRef = useRef(false);
  const seq = useRef(0);
  const idPrefix = useId();

  const commit = useCallback((next: QueuedToast[]) => {
    queue.current = next;
    setToasts(next);
  }, []);

  const disarm = useCallback((id: string) => {
    const timer = timers.current.get(id);
    if (timer?.handle !== undefined) clearTimeout(timer.handle);
    timers.current.delete(id);
  }, []);

  const remove = useCallback(
    (id: string) => {
      disarm(id);
      // Ids come from one sequence, so the id names one item in one list. The
      // other list keeps its identity, so a removal that matches nothing (an
      // id already gone) lets React bail out of the re-render.
      if (queue.current.some((t) => t.id === id)) commit(queue.current.filter((t) => t.id !== id));
      setAnnouncements((prev) => (prev.some((a) => a.id === id) ? prev.filter((a) => a.id !== id) : prev));
    },
    [commit, disarm],
  );

  /** Arm (or re-arm) one toast's timer for `ms`. Paused timers are recorded
   * but not scheduled, so a toast raised while the pointer is already inside
   * the region does not start burning down. */
  const arm = useCallback(
    (id: string, ms: number) => {
      const state: TimerState = pausedRef.current
        ? { handle: undefined, remaining: ms, startedAt: undefined }
        : { handle: setTimeout(() => remove(id), ms), remaining: ms, startedAt: Date.now() };
      timers.current.set(id, state);
    },
    [remove],
  );

  const show = useCallback(
    ({ key, duration: own, variant = "neutral", action, ...rest }: ToastOptions): string => {
      const known = key === undefined ? undefined : queue.current.find((t) => t.key === key);
      const id = known?.id ?? `${idPrefix}-${seq.current++}`;

      // Those that apply; no timer is the longest.
      const times = [variant === "danger" && dangerDuration, action != null && actionDuration].filter((t) => t !== false);
      const longest = times.length === 0 ? duration : Math.max(...times.map((t) => t ?? Infinity));
      const lifetime = (own === undefined ? longest : own) ?? Infinity;
      const timed = lifetime <= LONGEST_TIMER;

      const toast: QueuedToast = { ...rest, id, key, variant, action, timed };
      let next = known ? queue.current.map((t) => (t === known ? toast : t)) : [...queue.current, toast];
      // D190: only what would leave anyway is pushed out, and never the new one.
      while (next.length > limit) {
        const evicted = next.find((t) => t.timed && t !== toast);
        if (!evicted) break;
        disarm(evicted.id);
        next = next.filter((t) => t !== evicted);
      }
      commit(next);

      disarm(id);
      if (timed) arm(id, lifetime);
      return id;
    },
    [actionDuration, arm, commit, dangerDuration, disarm, duration, idPrefix, limit],
  );

  const announce = useCallback(
    (message: ReactNode, { politeness = "polite" }: AnnounceOptions = {}): string => {
      const id = `${idPrefix}-${seq.current++}`;
      // Its own list: the eviction loop in show() never sees it (D91).
      setAnnouncements((prev) => [...prev, { id, message, politeness }]);
      arm(id, ANNOUNCEMENT_DWELL);
      return id;
    },
    [arm, idPrefix],
  );

  const clear = useCallback(() => {
    for (const timer of timers.current.values()) {
      if (timer.handle !== undefined) clearTimeout(timer.handle);
    }
    timers.current.clear();
    commit([]);
    setAnnouncements([]);
  }, [commit]);

  const pause = useCallback(() => {
    if (pausedRef.current) return;
    pausedRef.current = true;
    for (const [id, timer] of timers.current) {
      if (timer.handle === undefined) continue;
      clearTimeout(timer.handle);
      const elapsed = timer.startedAt === undefined ? 0 : Date.now() - timer.startedAt;
      timers.current.set(id, {
        handle: undefined,
        remaining: Math.max(0, timer.remaining - elapsed),
        startedAt: undefined,
      });
    }
  }, []);

  const resume = useCallback(() => {
    if (!pausedRef.current) return;
    pausedRef.current = false;
    for (const [id, timer] of timers.current) {
      if (timer.handle !== undefined) continue;
      timers.current.set(id, {
        handle: setTimeout(() => remove(id), timer.remaining),
        remaining: timer.remaining,
        startedAt: Date.now(),
      });
    }
  }, [remove]);

  // D190: two reasons to pause, each with an end of its own.
  const hovered = useRef(false);
  const focused = useRef(false);
  const settle = useCallback(() => {
    if (hovered.current || focused.current) pause();
    else resume();
  }, [pause, resume]);

  const unfollow = useRef(() => {});
  /** The pointer is over a toast. Followed on the document from here: a toast
   * removed from under it need not report that it left. */
  const onPointerEnter = () => {
    unfollow.current();
    const el = stack.current;
    const doc = el?.ownerDocument;
    if (!el || !doc) return;
    const onMove = (event: PointerEvent) => {
      // An `out` to nowhere: the pointer left the window, or the finger lifted.
      if (event.type === "pointerout" ? event.relatedTarget !== null : event.composedPath().includes(el)) return;
      unfollow.current();
      hovered.current = false;
      settle();
    };
    doc.addEventListener("pointerover", onMove, true);
    doc.addEventListener("pointerout", onMove, true);
    unfollow.current = () => {
      doc.removeEventListener("pointerover", onMove, true);
      doc.removeEventListener("pointerout", onMove, true);
    };
    hovered.current = true;
    settle();
  };
  useEffect(() => () => unfollow.current(), []);

  /** Focus is no longer in the stack. When only the window lost it, it still is. */
  const checkFocus = useCallback(() => {
    const el = stack.current;
    const active = (el?.getRootNode() as Document | ShadowRoot | undefined)?.activeElement;
    if (!focused.current || (active && el?.contains(active))) return;
    focused.current = false;
    settle();
  }, [settle]);
  // Firefox reports no blur when the focused toast is removed.
  useEffect(checkFocus, [toasts, checkFocus]);

  // A provider torn down with toasts in flight must not fire into a dead tree.
  useEffect(() => {
    const pending = timers.current;
    return () => {
      for (const timer of pending.values()) {
        if (timer.handle !== undefined) clearTimeout(timer.handle);
      }
      pending.clear();
    };
  }, []);

  const handle = useMemo<ToastHandle>(
    () => ({ show, announce, dismiss: remove, clear }),
    [show, announce, remove, clear],
  );

  return (
    <ToastContext.Provider value={handle}>
      {children}
      <div
        ref={stack}
        onPointerEnter={onPointerEnter}
        onFocusCapture={(event) => {
          focused.current = showsRing(event.target);
          settle();
        }}
        onKeyDownCapture={() => {
          // Focus a click put here is the keyboard's from now on.
          focused.current = true;
          settle();
        }}
        onBlurCapture={checkFocus}
      >
        <ToastRegion {...regionProps} placement={placement}>
          {toasts.map((t) => (
            <Toast
              key={t.id}
              variant={t.variant}
              action={t.action}
              politeness={t.politeness}
              statusLabel={t.statusLabel}
              dismissLabel={t.dismissLabel ?? dismissLabel}
              onDismiss={() => remove(t.id)}
            >
              {t.message}
            </Toast>
          ))}
          {announcements.map((a) => (
            <Announcement key={a.id} politeness={a.politeness}>
              {a.message}
            </Announcement>
          ))}
        </ToastRegion>
      </div>
    </ToastContext.Provider>
  );
}
