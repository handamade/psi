import { cloneElement, useCallback, useLayoutEffect, useRef } from "react";
import type { MouseEvent, ReactNode, Ref } from "react";
import {
  fillLink,
  joinClass,
  linkChild,
  linkLabel,
  opensElsewhere,
  useNestedLinkWarning,
} from "../internal/link/linkChild.js";
import { useLinkHref } from "../internal/useLinkHref.js";
import { useMergedRef } from "../internal/useMergedRef.js";
import { panelId, tabId, useTabsContext } from "./Tabs.js";
import styles from "./tabs.module.css";

export interface TabProps {
  /** Pairs this tab with the `TabPanel` of the same value. */
  value: string;
  /** Label — keep it to one or two words. For a tab that is a link of your
   * router's, that link, with the label in it, as the only child (D204). */
  children: ReactNode;
  /** Make the tab a real link to this address (D204), for a tab that the app
   * keeps in its address: it can be opened in a new browser tab or copied. A
   * plain press still only calls `onValueChange`. */
  href?: string;
  /** A `<Count>` after the label (D204). Its text joins the tab's name
   * ("Blocked 4"). */
  count?: ReactNode;
  /** Reachable by the arrow keys and announced, but never selected (D131). A
   * link then has no address. */
  disabled?: boolean;
  className?: string;
  /** Forwarded ref to the underlying `<button>`, or to the `<a>` of a link. */
  ref?: Ref<HTMLButtonElement | HTMLAnchorElement>;
}

/** One `role="tab"` (D67). Renders a real `<button>`, or a link (D204).
 *
 * `disabled` sets `aria-disabled` rather than the `disabled` attribute, so the
 * tab stays focusable and discoverable to assistive tech — the same choice
 * MenuItem made (D53). The arrow keys reach it too; it takes
 * focus but never the selection.
 *
 * A tab with an address of its own is a link: with `href`, or with your router's
 * link as the only child, with its `href` or `to` on it. A plain press does not
 * follow it. It calls `onValueChange`, as the arrow keys do, and the app changes
 * the address there. A press with Ctrl, Cmd or Shift, or with the middle button,
 * is the browser's: it opens the address elsewhere, and nothing is selected.
 *
 * Changed in 0.48.0: a link as the only child used to sit inside the tab's button,
 * and a press followed it. It is the tab now, and a press no longer follows it:
 * change the address in `onValueChange`. */
export function Tab({ value, children, href, count, disabled = false, className, ref }: TabProps) {
  const ctx = useTabsContext("Tab");
  const selected = ctx.value === value;
  const innerRef = useRef<HTMLButtonElement | HTMLAnchorElement | null>(null);
  const { registerTab } = ctx;

  const link = href === undefined ? linkChild(children) : null;
  // The link's own ref is kept.
  const fillRefs = useMergedRef(innerRef, ref, link?.props.ref as Ref<HTMLButtonElement | HTMLAnchorElement> | undefined);
  // A disabled router's link is another element than the live one (below), so the
  // focus is handed from the old to the new (D211). React clears a ref just before
  // it removes the element, which is the last moment the old one has it.
  const hadFocus = useRef(false);
  const setRef = useCallback(
    (el: HTMLButtonElement | HTMLAnchorElement | null) => {
      const leave = () => {
        hadFocus.current = innerRef.current?.matches(":focus") ?? false;
      };
      // A link that merges refs of its own may drop the cleanup, as React
      // Router's does, and call with null.
      if (!el) {
        leave();
        fillRefs(null);
        return;
      }
      const clear = fillRefs(el);
      return () => {
        leave();
        clear?.();
      };
    },
    [fillRefs],
  );
  useLayoutEffect(() => {
    const lost = hadFocus.current;
    hadFocus.current = false;
    const el = innerRef.current;
    if (lost && el && el.ownerDocument.activeElement === el.ownerDocument.body) el.focus({ preventScroll: true });
  });
  const liveHref = useLinkHref(href, disabled);
  useNestedLinkWarning(innerRef, "Tab");

  // Tell Tabs this tab exists, so it can pick the list's tab stop (D93).
  useLayoutEffect(
    () => registerTab?.({ value, disabled, el: innerRef.current }),
    [registerTab, value, disabled],
  );

  // The keyboard writes tabIndex straight to the DOM (useTabsKeyboard), so a
  // disabled tab it focused (D131) keeps a DOM 0 that its unchanged prop never
  // overwrites; a later click elsewhere would leave two stops. Whenever the
  // stop moves, every tab re-takes its own (D132).
  const stop = ctx.tabStop ?? ctx.value;
  useLayoutEffect(() => {
    if (innerRef.current) innerRef.current.tabIndex = stop === value ? 0 : -1;
  }, [stop, value]);

  const shared = {
    role: "tab",
    id: tabId(ctx.idPrefix, value),
    "data-psi-tab": true,
    "data-orientation": ctx.orientation,
    "data-value": value,
    "aria-selected": selected,
    "aria-controls": panelId(ctx.idPrefix, value),
    "aria-disabled": disabled || undefined,
    // Roving tabindex: one stop for the list. Tabs decides which tab holds it
    // (D93): the selected one, or the first enabled one when `value` matches
    // no tab. A provider without `tabStop` leaves it to `value`.
    tabIndex: stop === value ? 0 : -1,
  } as const;
  const cls = [styles.tab, className].filter(Boolean).join(" ");
  const counted = count !== undefined && count !== null && count !== false;
  // The space is for the name: "Blocked 4".
  const fill = (label: ReactNode) =>
    counted ? (
      <>
        {label} <span className={styles.count}>{count}</span>
      </>
    ) : (
      label
    );
  const press = (event: MouseEvent<HTMLAnchorElement>) => {
    if (!disabled && opensElsewhere(event)) return;
    // A router's link leaves a prevented press alone.
    event.preventDefault();
    if (!disabled) ctx.onValueChange(value);
  };

  if (link && !disabled) {
    return cloneElement(link, {
      ...shared,
      ref: setRef,
      className: joinClass(link.props.className, cls),
      onClick: (event: MouseEvent<HTMLAnchorElement>) => {
        link.props.onClick?.(event);
        press(event);
      },
      ...(counted ? { children: fillLink(link, fill) } : null),
    });
  }
  if (link || href !== undefined) {
    return (
      <a {...shared} ref={setRef} href={link ? undefined : liveHref} className={cls} onClick={press}>
        {fill(link ? linkLabel(link) : children)}
      </a>
    );
  }
  return (
    <button
      ref={setRef}
      type="button"
      {...shared}
      className={cls}
      onClick={() => {
        if (!disabled) ctx.onValueChange(value);
      }}
    >
      {fill(children)}
    </button>
  );
}
