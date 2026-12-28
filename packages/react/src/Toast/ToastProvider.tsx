import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { HTMLAttributes, MouseEvent as ReactMouseEvent, PointerEvent as ReactPointerEvent, ReactNode, Ref } from "react";
import { Announcement } from "./Announcement.js";
import { Toast } from "./Toast.js";
import type { ToastPoliteness, ToastVariant } from "./Toast.js";
import { ToastRegion } from "./ToastRegion.js";
import type { ToastFocusReturnReason, ToastPlacement } from "./ToastRegion.js";
import { useLatestRef } from "../internal/focus/focusReturn.js";
import type { FocusReturnEvent } from "../internal/focus/focusReturn.js";
import { rendersNothing } from "../internal/rendersNothing.js";
import { ROOM } from "./stack.js";
import type { ToastStack } from "./stack.js";
import { PileContext } from "./useToastStack.js";
import type { Pile } from "./useToastStack.js";
import { ToastContext } from "./useToast.js";
import type { AnnounceOptions, ToastHandle, ToastOptions } from "./useToast.js";

/** How long an announcement stays in its live wrapper, in ms (D91). Long
 * enough for a screen reader to start speaking a node that was added; short
 * enough that the wrapper does not accumulate stale text. The portal ran the
 * same value before Psi owned it. */
const ANNOUNCEMENT_DWELL = 1000;

/** The longest wait setTimeout can count, in ms. Anything longer fires at once. */
const LONGEST_TIMER = 2 ** 31 - 1;

/** What tells where the pointer is. `pointermove`, because from the gap in an open
 * pile it can leave the stack without coming over another element (D232). */
const FOLLOWED = ["pointerover", "pointerout", "pointermove"];

/** An element that keeps the pointer's events and a tap to itself. */
const isFrame = (el: EventTarget | null | undefined) => el instanceof Element && el.matches("iframe, frame, object, embed");

/** How long the pointer may be in a gap of the pile over such an element, in ms. */
const LOST = 400;

/** What a tap acts on, so that it opens no pile. */
const CONTROL = "a, button, input, select, textarea, summary, label, [role], [tabindex]";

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
  /** Shows every toast in full. Changed in 0.51.0: a `neutral` or `success` toast
   * with a timer and no action goes behind the next one like it (D232), and they
   * all come forward with the pointer or keyboard focus on them and at a tap. Set
   * this for the old look. @default false */
  expanded?: boolean;
  /** Corner the stack occupies. `start` is the left edge, and the right edge in
   * a right-to-left page. Changed in 0.47.0: `start` was the left edge there
   * too. @default "bottom-end" */
  placement?: ToastPlacement;
  /** Forwarded to ToastRegion: called when the toast that held focus is
   * removed and Psi is about to hand focus on (D147). See the Focus guide. */
  onFocusReturn?: (event: FocusReturnEvent<ToastFocusReturnReason>) => void;
  /** Forwarded to ToastRegion: the key that puts focus on the stack, such as
   * `"Alt+T"`, or `null` for none (D207). @default "F8" */
  focusKey?: string | null;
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
  /** Counts the calls of show(): which toast is the latest news (D232). */
  shown: number;
}

/** Speech only: rendered as an Announcement, never counted against `limit`. */
interface QueuedAnnouncement {
  id: string;
  message: ReactNode;
  politeness: ToastPoliteness;
}

/** D232: short news that leaves by itself may lie behind newer news. What needs
 * an answer, and what the app sends to the assertive half, may not. */
function mayBeCovered({ timed, action, variant, politeness }: QueuedToast): boolean {
  return timed && rendersNothing(action) && (variant === "neutral" || variant === "success") && politeness !== "assertive";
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
 * deliberately narrow. Psi rejected internal state for Dialog and Menu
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
 * because nobody may have read them. A stack taller than the window scrolls
 * (D207), and a new toast is brought into view unless the pointer
 * or keyboard focus is in the stack.
 *
 * **The pile** (D232). Changed in 0.51.0: short news goes behind the next one
 * and shows its edge there. It comes forward while the pointer or keyboard focus
 * is on it, or from a tap until the next one, and the timers wait
 * meanwhile. An error, a warning, a toast with an action or with no timer is
 * never covered, and under a modal dialog, where nobody can open the pile, none
 * is. `expanded` turns it off.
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
  expanded = false,
  placement = "bottom-end",
  dismissLabel,
  children,
  ...regionProps
}: ToastProviderProps) {
  const [toasts, setToasts] = useState<QueuedToast[]>([]);
  const [announcements, setAnnouncements] = useState<QueuedAnnouncement[]>([]);
  const timers = useRef(new Map<string, TimerState>());
  /** Each toast on the page, by its element. */
  const drawn = useRef(new WeakMap<Element, QueuedToast>());
  const expandedRef = useLatestRef(expanded);
  const pile = useMemo<Pile>(
    () => ({
      stack: { current: null as ToastStack | null },
      shownAt: (el) => {
        const toast = drawn.current.get(el);
        return toast && !expandedRef.current && mayBeCovered(toast) ? toast.shown : undefined;
      },
    }),
    [expandedRef],
  );
  // The region's own effect ran before the ref was written.
  useLayoutEffect(() => pile.stack.current?.arrange(), [expanded, pile]);
  /** The toasts as of the last call, so that two calls in one tick see each
   * other; `toasts` is what is rendered. */
  const queue = useRef<QueuedToast[]>([]);
  /** The toast last shown, until it has been drawn. */
  const latest = useRef<string>(undefined);
  const stack = useRef<HTMLDivElement>(null);
  const pausedRef = useRef(false);
  const seq = useRef(0);
  const shows = useRef(0);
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
      const times = [variant === "danger" && dangerDuration, !rendersNothing(action) && actionDuration].filter((t) => t !== false);
      const longest = times.length === 0 ? duration : Math.max(...times.map((t) => t ?? Infinity));
      const lifetime = (own === undefined ? longest : own) ?? Infinity;
      const timed = lifetime <= LONGEST_TIMER;

      const toast: QueuedToast = { ...rest, id, key, variant, action, timed, shown: shows.current++ };
      let next = known ? queue.current.map((t) => (t === known ? toast : t)) : [...queue.current, toast];
      // D190: only what would leave anyway is pushed out, and never the new one.
      while (next.length > limit) {
        const evicted = next.find((t) => t.timed && (t !== toast || limit < 1));
        if (!evicted) break;
        disarm(evicted.id);
        next = next.filter((t) => t !== evicted);
      }
      latest.current = id;
      commit(next);

      disarm(id);
      if (timed && next.includes(toast)) arm(id, lifetime);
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
  /** The pointers over the stack: a finger elsewhere does not end the mouse's hover. */
  const pointers = useRef(new Set<number>());
  /** What holds the keyboard's focus. It can stand outside the stack in the
   * page: React sends the events of a portal, such as a toast's menu, here. */
  const focused = useRef<Element | null>(null);
  /** A pile that a tap opened: a finger does not hover (D232). Ends the wait for the next tap. */
  const tapped = useRef<(() => void) | null>(null);
  const settle = useCallback(() => {
    if (pointers.current.size > 0 || focused.current || tapped.current) pause();
    else {
      resume();
      pile.stack.current?.close();
    }
  }, [pause, resume, pile]);
  const endTap = useCallback(() => {
    if (!tapped.current) return;
    tapped.current();
    tapped.current = null;
    settle();
  }, [settle]);

  /** Opens the pile an event happened in: all of them when it was on the stack itself. */
  const openAt = (target: EventTarget) => {
    if (!(target instanceof Element)) return false;
    const toast = target.matches("[data-psi-toast-region]") ? "all" : target.closest("[data-psi-toast]");
    return toast !== null && (pile.stack.current?.open(toast) ?? false);
  };

  const touching = useRef(false);
  const onClick = ({ target }: ReactMouseEvent) => {
    if (!touching.current || !(target instanceof Element)) return;
    const toast = target.closest("[data-psi-toast]");
    if (!toast || toast.contains(target.closest(CONTROL))) return;
    if (tapped.current) return endTap();
    if (!openAt(toast)) return settle(); // which forgets this toast again
    const doc = toast.ownerDocument;
    const onDown = (event: PointerEvent) => {
      if (!stack.current || !event.composedPath().includes(stack.current)) endTap();
    };
    // A tap in an iframe is only seen as the window losing its focus to it, or, in
    // Firefox, as a finger that comes over it.
    const onOver = (event: PointerEvent) => {
      if (event.pointerType === "touch" && isFrame(event.composedPath()[0])) endTap();
    };
    const onBlur = () => void setTimeout(() => isFrame(doc.activeElement) && endTap());
    doc.addEventListener("pointerdown", onDown, true);
    doc.addEventListener("pointerover", onOver, true);
    doc.defaultView?.addEventListener("blur", onBlur);
    tapped.current = () => {
      doc.removeEventListener("pointerdown", onDown, true);
      doc.removeEventListener("pointerover", onOver, true);
      doc.defaultView?.removeEventListener("blur", onBlur);
    };
    settle();
  };

  const unfollow = useRef(() => {});
  /** The pointer is over a toast. Followed on the page from here: a toast
   * removed from under it need not report that it left. */
  const onPointerOver = ({ pointerId, pointerType, target }: ReactPointerEvent) => {
    // Not a finger: it would open the pile as it lands, and close it as it lifts.
    if (pointerType !== "touch") openAt(target);
    unfollow.current();
    const el = stack.current;
    if (!el) return;
    let lost: ReturnType<typeof setTimeout> | undefined;
    const gone = (id: number) => {
      if (!pointers.current.delete(id)) return;
      if (pointers.current.size === 0) unfollow.current();
      settle();
    };
    const onMove = (event: PointerEvent) => {
      clearTimeout(lost);
      // An `out` to nowhere: the pointer left the window, or the finger lifted.
      if (event.type === "pointerout") {
        if (event.relatedTarget !== null) return;
      } else if (event.composedPath().includes(el)) return;
      else if (pile.stack.current?.holds(event.clientX, event.clientY)) {
        // Over an iframe this is the last we hear of it.
        if (isFrame(event.composedPath()[0])) lost = setTimeout(() => gone(event.pointerId), LOST);
        return;
      }
      gone(event.pointerId);
    };
    // Each shadow root on the way up as well: a move inside one stays there.
    const roots: Node[] = [el.getRootNode()];
    for (let root = roots[0]; root instanceof ShadowRoot; roots.push(root)) root = root.host.getRootNode();
    for (const root of roots) {
      for (const type of FOLLOWED) root.addEventListener(type, onMove as EventListener, true);
    }
    unfollow.current = () => {
      clearTimeout(lost);
      for (const root of roots) {
        for (const type of FOLLOWED) root.removeEventListener(type, onMove as EventListener, true);
      }
    };
    pointers.current.add(pointerId);
    settle();
  };

  /** Whether focus has gone. When only the window lost it, it is still there. */
  const checkFocus = useCallback(() => {
    const el = focused.current;
    if (!el || (el.isConnected && (el.getRootNode() as Document | ShadowRoot).activeElement === el)) return;
    focused.current = null;
    settle();
  }, [settle]);

  const elements = useRef(new Map<string, HTMLElement>());
  useEffect(() => {
    // Nothing is left to read in the pile that was tapped.
    if (!pile.stack.current?.isOpen()) endTap();
    // Firefox reports no blur when the focused toast is removed.
    checkFocus();
    // In a stack taller than the window, bring in the toast just shown, unless
    // someone is reading the stack. By hand: scrollIntoView can move the page.
    const el = latest.current === undefined ? undefined : elements.current.get(latest.current);
    latest.current = undefined;
    const region = el?.offsetParent;
    if (!el || !region || pausedRef.current) return;
    const top = el.offsetTop - ROOM;
    const bottom = el.offsetTop + el.offsetHeight + ROOM;
    if (top < region.scrollTop) region.scrollTop = top;
    else if (bottom > region.scrollTop + region.clientHeight) region.scrollTop = bottom - region.clientHeight;
    else return;
    pile.stack.current?.arrange(false); // the scrolling is no way for a toast to travel
  }, [toasts, checkFocus, endTap, pile]);

  // A provider torn down with toasts in flight must not fire into a dead tree.
  // Paused, not dropped: StrictMode and Activity bring the same toasts back.
  useEffect(() => {
    settle();
    return () => {
      unfollow.current();
      tapped.current?.();
      tapped.current = null;
      pointers.current.clear();
      focused.current = null;
      pause();
    };
  }, [pause, settle]);

  const handle = useMemo<ToastHandle>(
    () => ({ show, announce, dismiss: remove, clear }),
    [show, announce, remove, clear],
  );

  return (
    <ToastContext.Provider value={handle}>
      {children}
      <div
        ref={stack}
        onPointerOver={onPointerOver}
        onPointerDownCapture={(event) => void (touching.current = event.pointerType === "touch")}
        onClick={onClick}
        onFocusCapture={(event) => {
          focused.current = showsRing(event.target) ? event.target : null;
          if (focused.current) openAt(event.target);
          settle();
        }}
        onKeyDownCapture={(event) => {
          // Focus a click put here is the keyboard's from now on.
          focused.current = event.target as Element;
          openAt(event.target);
          settle();
        }}
        onBlurCapture={checkFocus}
      >
        <PileContext.Provider value={pile}>
          <ToastRegion {...regionProps} placement={placement}>
            {toasts.map((t) => (
              <Toast
                key={t.id}
                ref={(el) => {
                  if (el) {
                    elements.current.set(t.id, el);
                    drawn.current.set(el, t);
                  }
                  return () => void elements.current.delete(t.id);
                }}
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
        </PileContext.Provider>
      </div>
    </ToastContext.Provider>
  );
}
