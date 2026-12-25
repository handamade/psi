import { useContext, useId, useLayoutEffect, useRef, useState } from "react";
import type { ReactNode, Ref } from "react";
import { RailContext } from "../AppShell/RailContext.js";
import { IconChevronDown } from "../icons/IconChevronDown.js";
import { useMergedRef } from "../internal/useMergedRef.js";
import styles from "./nav-tree.module.css";

const SIDEBAR = "[data-psi-app-shell-sidebar-scroller]";

export interface NavGroupProps {
  /** The group's visible label, such as "Reports". */
  label: ReactNode;
  /** An icon before the label (D124), passed without a size. Decorative
   * (`aria-hidden`), sized by `--psi-nav-tree-icon-size`, coloured with the
   * label. It stays when the group is closed: only the chevron turns. */
  icon?: ReactNode;
  /** A `<Count>` after the label (D204), at the row's inline end before the
   * chevron, as on a `NavItem`. Its text joins the button's name ("Reports 12").
   * It shows whether the group is open or closed; to say what a closed group
   * hides, pass it only while `open` is false. */
  count?: ReactNode;
  /** Whether the group's items are shown. Controlled. */
  open: boolean;
  /** Called with the next state when the button is pressed. The group never
   * changes `open` itself. */
  onOpenChange: (open: boolean) => void;
  /** `NavItem`s of the group. */
  children: ReactNode;
  className?: string;
  /** Forwarded ref to the group's `<li>` (D208). */
  ref?: Ref<HTMLLIElement>;
}

/** A collapsible group of `NavItem`s in a `NavTree` (D88). Controlled-only,
 * like `Tabs` (D67): `open` and `onOpenChange` are required and nothing is
 * remembered. Renders a native `<button aria-expanded aria-controls>` over a
 * `<ul>` that is `hidden` when closed, so the items leave the layout and the
 * accessibility tree while `aria-controls` keeps naming an element. The
 * chevron turns with the state and is `aria-hidden`: the label and
 * `aria-expanded` carry the meaning; `--psi-nav-tree-chevron-fg` colours it.
 * The `<li>` carries `data-psi-nav-group` (D189), so a test or a rule of your
 * own can find it.
 *
 * In an `AppShell` whose sidebar is closed to a rail no group's entries are
 * drawn, so every group says it is closed there, whatever `open` is. Pressing
 * one opens the sidebar and calls `onOpenChange(true)`, or nothing when `open`
 * is true already. A group in a popover or a `Dialog` that the sidebar holds
 * follows `open` as anywhere else.
 *
 * Changed in 0.47.0: in the rail a group with `open` has `aria-expanded="false"`
 * and a `hidden` list. It said it was expanded. */
export function NavGroup({ label, icon, count, open, onOpenChange, children, className, ref }: NavGroupProps) {
  const rootRef = useRef<HTMLLIElement>(null);
  const setRef = useMergedRef(rootRef, ref);
  const railed = useContext(RailContext);
  // A flyout or a dialog that the sidebar holds is not in the rail, wherever a
  // portal puts it. So: is the sidebar the nearest of these around the group?
  const [apart, setApart] = useState(false);
  useLayoutEffect(() => {
    if (railed) setApart(!rootRef.current!.closest(`[popover], dialog, ${SIDEBAR}`)?.matches(SIDEBAR));
  }, [railed]);
  const inRail = railed && !apart;
  const shown = open && !inRail;
  const listId = useId();
  const hasIcon = icon !== undefined && icon !== null && icon !== false;
  const hasCount = count !== undefined && count !== null && count !== false;
  // D124: with an icon, the group's items line up under the label's text.
  const cls = [hasIcon ? styles.withIcon : null, className].filter(Boolean).join(" ") || undefined;
  return (
    <li ref={setRef} className={cls} data-psi-nav-group="">
      <button
        type="button"
        className={styles.groupButton}
        aria-expanded={shown}
        aria-controls={listId}
        // In a rail the shell opens the sidebar as the press comes down to here;
        // an open group is then right, and the press ends. In the capture phase:
        // by the time of onClick React may have drawn the open sidebar.
        onClickCapture={(event) => {
          if (inRail && open) event.stopPropagation();
        }}
        onClick={() => onOpenChange(!open)}
      >
        {hasIcon ? (
          <span className={styles.icon} aria-hidden="true">
            {icon}
          </span>
        ) : null}
        <span className={styles.groupLabel}>{label}</span>
        {hasCount ? (
          <>
            {" "}
            <span className={styles.countSlot}>{count}</span>
          </>
        ) : null}
        <IconChevronDown size={16} className={styles.chevron} aria-hidden="true" />
      </button>
      <ul id={listId} className={styles.groupList} hidden={!shown}>
        {children}
      </ul>
    </li>
  );
}
