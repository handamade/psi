// packages/react/src/internal/focus/focusReturn.ts
import { useLayoutEffect, useRef } from "react";
import type { RefObject } from "react";

/** D147: what a hand-back tells the consumer, through `onFocusReturn`.
 * Focusing your own element inside the handler takes over; `preventDefault()`
 * alone leaves focus where it is. See the Focus guide. */
export interface FocusReturnEvent<R extends string = string> {
  /** Where Psi is about to put focus; null when Psi has no target. For a
   * Dialog that closes, the element the platform has already focused. */
  readonly target: HTMLElement | null;
  /** Why focus is being handed back. */
  readonly reason: R;
  /** Psi will not move focus. A no-op for a Dialog that closes, whose move the
   * platform has already made; it works for Dialog's `"rescue"` (D177). */
  preventDefault(): void;
  readonly defaultPrevented: boolean;
}

/** <body>, <html> and no element at all are nowhere: focus there is lost, and
 * they are never a place to go back to. */
export function isNowhere(el: EventTarget | null | undefined): boolean {
  if (el == null) return true;
  const doc = (el as Node).ownerDocument;
  return doc != null && (el === doc.body || el === doc.documentElement);
}

/** D147, the one rule: Psi moves focus only when focus is lost. True when the
 * active element is `departing` or inside it; with `includeNowhere` (the
 * default) also when it is null, <body>, <html> or disconnected. A container
 * that is still in the document passes `includeNowhere: false`, so that focus
 * a click put on <body> is not pulled back. `caughtBy` is the element a press
 * left focus on because the browser does not focus what was pressed (D218). */
export function isFocusLost(
  departing: Element | null,
  { includeNowhere = true, caughtBy = null }: { includeNowhere?: boolean; caughtBy?: Element | null } = {},
): boolean {
  const doc = departing?.ownerDocument ?? document;
  const active = doc.activeElement;
  if (caughtBy != null && active === caughtBy) return true;
  if (isNowhere(active) || !active?.isConnected) return includeNowhere;
  return departing != null && departing.contains(active);
}

/** What a press on `trigger` left focus on, when that is not the trigger: Safari
 * does not focus a button that is pressed. Focus is then nowhere, or on what is
 * around the button and takes it, such as a Dialog. Null when an app's own click
 * handler has moved focus since `atClick`, what had it as the click began (D218). */
export function focusCaughtBy(trigger: HTMLElement | null, atClick: Element | null): Element | null {
  const active = trigger?.ownerDocument.activeElement ?? null;
  return active !== null && active === atClick && active !== trigger && active.contains(trigger) ? active : null;
}

export function createFocusReturnEvent<R extends string>(
  target: HTMLElement | null,
  reason: R,
): FocusReturnEvent<R> {
  let prevented = false;
  return {
    target,
    reason,
    preventDefault() {
      prevented = true;
    },
    get defaultPrevented() {
      return prevented;
    },
  };
}

/** Nodes that left the page with their hand-back declined. */
const declined = new WeakSet<Node>();

/** D176: whether the hand-back of `departing`, or of something it left with,
 * was declined. A Tag in a message, or a message in another, asks before its
 * own hand-back: one `preventDefault()` answers for all that went. A Dialog
 * does not ask, because its rescue keeps the keyboard inside a modal. */
export function wasDeclined(departing: Node): boolean {
  for (let node: Node | null = departing; node; node = node.parentNode) {
    if (declined.has(node)) return true;
  }
  return false;
}

export interface HandBackOptions<R extends string> {
  /** The element that held focus and is leaving (removed, hidden or disabled). */
  departing: Element | null;
  /** @default true. See isFocusLost. */
  includeNowhere?: boolean;
  /** See isFocusLost. */
  caughtBy?: Element | null;
  /** Where focus may go, best first. The first non-null one is the event's target. */
  candidates: ReadonlyArray<HTMLElement | null | undefined>;
  reason: R;
  onFocusReturn?: (event: FocusReturnEvent<R>) => void;
}

/** D147: hand focus back when it is lost, letting the consumer see, decline or
 * redirect the move. Returns the candidate that took focus, or null. */
export function handBackFocus<R extends string>({
  departing,
  includeNowhere = true,
  caughtBy = null,
  candidates,
  reason,
  onFocusReturn,
}: HandBackOptions<R>): HTMLElement | null {
  if (!isFocusLost(departing, { includeNowhere, caughtBy })) return null;
  const list = candidates.filter((el): el is HTMLElement => el != null);
  const event = createFocusReturnEvent(list[0] ?? null, reason);
  onFocusReturn?.(event);
  if (event.defaultPrevented) {
    if (departing && !departing.isConnected) declined.add(departing);
    return null;
  }
  if (!isFocusLost(departing, { includeNowhere, caughtBy })) return null;
  const doc = departing?.ownerDocument ?? document;
  for (const el of list) {
    el.focus();
    if (doc.activeElement === el) return el;
  }
  return null;
}

/** D147: a ref that always holds the latest render's value, for a handler read
 * from an effect or an observer that outlives the render that set it. */
export function useLatestRef<T>(value: T): RefObject<T> {
  const ref = useRef(value);
  useLayoutEffect(() => {
    ref.current = value;
  });
  return ref;
}
