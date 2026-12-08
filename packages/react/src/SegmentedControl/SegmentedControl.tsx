import {
  Children,
  createContext,
  isValidElement,
  useContext,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { HTMLAttributes, KeyboardEvent, ReactNode, Ref } from "react";
import { Menu } from "../Menu/Menu.js";
import { MenuItem } from "../Menu/MenuItem.js";
import { IconChevronDown } from "../icons/IconChevronDown.js";
import { fitWithHysteresis } from "./fitSegments.js";
import { TabsContext } from "../Tabs/Tabs.js";
import { useRovingStop } from "../Tabs/useRovingStop.js";
import type { RovingEntry } from "../Tabs/useRovingStop.js";
import { useTabsKeyboard } from "../Tabs/useTabsKeyboard.js";
import styles from "./segmented.module.css";

export type SegmentedControlSize = 24 | 32 | 40;

/** What a SegmentedControl does when its container is narrower than its
 * labels (D170). */
export type SegmentedControlOverflow = "truncate" | "menu";

/** What a SegmentedControl gives its Segments (D132). */
export interface SegmentedContextValue {
  /** `"tabs"` inside `Tabs`, `"radio"` on its own. */
  mode: "radio" | "tabs";
  value: string;
  onValueChange: (value: string) => void;
  /** The value of the segment that holds the control's one tab stop (D93). */
  tabStop: string;
  register?: (entry: RovingEntry) => () => void;
  /** Tabs' id prefix, so a segment and its TabPanel find each other. Empty in radio mode. */
  idPrefix: string;
  /** Values of the segments moved into the More menu (D170). Absent when
   * `overflow` is `"truncate"`. */
  hidden?: ReadonlySet<string>;
}

export const SegmentedContext = createContext<SegmentedContextValue | null>(null);

export interface SegmentedControlProps
  extends Omit<HTMLAttributes<HTMLDivElement>, "role" | "onChange" | "defaultValue"> {
  /** The selected segment's value (controlled). Given (with `onValueChange`),
   * the control is a radio group, wherever it sits. Left out (and
   * `onValueChange` too), it is the tab list of the `Tabs` around it, and Tabs
   * owns the value. A value that matches no segment selects nothing; the first
   * enabled segment takes the tab stop. */
  value?: string;
  /** Fires with the newly selected value; the consumer flips `value`. Pass it
   * with `value`, or leave both out to be a `Tabs`' tab list. */
  onValueChange?: (value: string) => void;
  /** Outer height in px, matching a Button of the same size. @default 32 */
  size?: SegmentedControlSize;
  /** Stretch to the container and give every segment an equal share. Without
   * it the control is as wide as its labels, and truncates them when its
   * container is narrower. @default false */
  fill?: boolean;
  /** What happens when the container is narrower than the labels (D170).
   * `"truncate"`: every label truncates with an ellipsis. `"menu"`: trailing
   * segments move, one at a time, into a More menu at the end of the pill; if
   * the selected one moves, the More button shows its label. Below two shown
   * segments the More button stands alone. With `"menu"` the control takes
   * its container's width and draws the pill at its start, so give it a
   * container sized to the room it may use; `className` and `style` go on that
   * outer box, everything else (the ARIA props, `ref`) on the group.
   * @default "truncate" */
  overflow?: SegmentedControlOverflow;
  /** The More button's label, for localisation (D170). @default "More" */
  moreLabel?: string;
  /** Accessible name for the group: the radio group, or the tab list inside `Tabs`. */
  "aria-label"?: string;
  /** Id of the element that names the group, in place of `aria-label`. */
  "aria-labelledby"?: string;
  /** Two to four `Segment`s. */
  children: ReactNode;
  /** Forwarded ref to the root element. */
  ref?: Ref<HTMLDivElement>;
}

/** A pill of 2–4 segments, one selected (D132). Two jobs, told apart by
 * `value` rather than a mode prop:
 *
 * - **With `value` and `onValueChange`** it is a radio group for a setting
 *   that applies at once (Light / Dark / System): `role="radiogroup"`,
 *   segments are `role="radio"`. That holds anywhere, beside a tab list too.
 * - **Without them, inside `Tabs`** it is the tab list, in place of `TabList`,
 *   switching the `TabPanel`s (Map / Trace): `role="tablist"`, segments are
 *   `role="tab"` with `aria-controls`. `Tabs` owns the value. Content inside a
 *   `TabPanel` does not see its Tabs, so it must sit outside the panels.
 *
 * One tab stop; the arrow keys move and select (both axes as a radio group,
 * Left/Right as a tab list), Home and End jump. A disabled segment is skipped
 * in a radio group, and focused but not selected in a tab list (D131).
 * Controlled only. A form value is a `RadioGroup`, not this: it submits
 * nothing. */
export function SegmentedControl({
  value,
  onValueChange,
  size = 32,
  fill = false,
  overflow = "truncate",
  moreLabel = "More",
  children,
  className,
  style,
  onKeyDown,
  ref,
  ...rest
}: SegmentedControlProps) {
  const menuMode = overflow === "menu";
  // D132: `value` decides. Given, the control is a radio group wherever it is
  // (a setting beside a tab list included). Left out, it is the tab list of
  // the Tabs it sits in. A TabPanel hides its Tabs from its content, so a
  // control in a panel never takes itself for that tab set's list.
  const standalone = value !== undefined || onValueChange !== undefined;
  const ctxTabs = useContext(TabsContext);
  const tabs = standalone ? null : ctxTabs;
  const inTabs = tabs !== null;
  const own = useRovingStop(value ?? "", "SegmentedControl", "segment");
  const innerRef = useRef<HTMLDivElement | null>(null);

  const select = inTabs ? tabs.onValueChange : onValueChange;
  const handleKeyDown = useTabsKeyboard({
    listRef: innerRef,
    orientation: inTabs ? "horizontal" : "both",
    onValueChange: (v) => select?.(v),
    // D170: a segment moved into the More menu is out of the arrow keys' reach.
    itemSelector: "[data-psi-segment]:not([hidden])",
    // A radio group skips a disabled segment, as native radios do; a tab list
    // reaches it without selecting it, as Tabs does (D131).
    skipDisabled: !inTabs,
  });

  const segments = readSegments(children);
  const selectedValue = inTabs ? tabs.value : (value ?? "");
  const fit = useSegmentOverflow({
    enabled: menuMode,
    segments,
    selected: segments.findIndex((s) => s.value === selectedValue),
    groupRef: innerRef,
    fill,
    remeasureKey: `${size}|${fill}|${moreLabel}|${segments.map((s) => `${s.value}\u0000${s.text}`).join("\u0001")}`,
  });
  const hidden = useMemo(
    () =>
      menuMode
        ? new Set(segments.slice(fit.shown).map((s) => s.value))
        : undefined,
    // segments is rebuilt each render; its values are what matters.
    [menuMode, fit.shown, segments.map((s) => s.value).join("\u0001")],
  );

  const baseCtx = useMemo<SegmentedContextValue | null>(() => {
    if (tabs) {
      return {
        mode: "tabs",
        value: tabs.value,
        onValueChange: tabs.onValueChange,
        tabStop: tabs.tabStop ?? tabs.value,
        register: tabs.registerTab,
        idPrefix: tabs.idPrefix,
      };
    }
    if (value === undefined || onValueChange === undefined) return null;
    return { mode: "radio", value, onValueChange, tabStop: own.tabStop, register: own.register, idPrefix: "" };
  }, [tabs, value, onValueChange, own.tabStop, own.register]);

  // D170: when the stop sits on a segment in the More menu, the first shown
  // enabled segment takes it, so Tab still reaches the group.
  const ctx = useMemo<SegmentedContextValue | null>(() => {
    if (!baseCtx || !hidden) return baseCtx;
    let tabStop = baseCtx.tabStop;
    if (hidden.has(tabStop)) {
      const firstShown = segments.find(
        (s) => !hidden.has(s.value) && !s.disabled,
      );
      if (firstShown) tabStop = firstShown.value;
    }
    return { ...baseCtx, tabStop, hidden };
  }, [baseCtx, hidden]);

  // Every hook has run; now the misuse checks (D67's posture: a silent
  // failure would surface far from its cause).
  if (!ctx) {
    throw new Error(
      standalone
        ? "Psi SegmentedControl: pass both value and onValueChange. On its own it is " +
            "a radio group and holds no state of its own."
        : "Psi SegmentedControl: pass value and onValueChange, or leave both out and " +
            "render it inside <Tabs> (not inside a TabPanel) to be that Tabs' tab list.",
    );
  }

  const setRef = (node: HTMLDivElement | null) => {
    innerRef.current = node;
    if (typeof ref === "function") ref(node);
    else if (ref) ref.current = node;
  };

  const group = (
    <div
      {...rest}
      ref={setRef}
      role={inTabs ? "tablist" : "radiogroup"}
      aria-orientation={inTabs ? "horizontal" : undefined}
      data-size={menuMode ? undefined : size}
      data-fill={menuMode ? undefined : fill || undefined}
      style={menuMode ? undefined : style}
      className={
        menuMode
          ? styles.group
          : [styles.root, styles[`size${size}`], fill && styles.fill, className]
              .filter(Boolean)
              .join(" ")
      }
      onKeyDown={(e: KeyboardEvent<HTMLDivElement>) => {
        onKeyDown?.(e);
        if (!e.defaultPrevented) handleKeyDown(e);
      }}
    >
      <SegmentedContext.Provider value={ctx}>{children}</SegmentedContext.Provider>
    </div>
  );

  if (!menuMode) return group;

  const moved = fit.measuring ? [] : segments.slice(fit.shown);
  const selectedMoved = moved.find((s) => s.value === ctx.value);
  const groupName = rest["aria-label"];
  return (
    <div
      ref={fit.boxRef}
      data-psi-segmented-overflow
      className={[styles.overflowBox, fill && styles.fill, className]
        .filter(Boolean)
        .join(" ")}
      style={style}
    >
      <div
        ref={fit.pillRef}
        data-size={size}
        data-fill={fill || undefined}
        data-measuring={fit.measuring || undefined}
        data-collapsed={(!fit.measuring && fit.shown === 0) || undefined}
        className={[styles.root, styles[`size${size}`], fill && styles.fill]
          .filter(Boolean)
          .join(" ")}
      >
        {group}
        {(fit.measuring || moved.length > 0) && (
          <OverflowMenu
            moreLabel={moreLabel}
            groupName={groupName}
            items={fit.measuring ? segments : moved}
            selectedValue={ctx.value}
            selectedLabel={fit.measuring ? undefined : selectedMoved?.label}
            measuring={fit.measuring}
            buttonRef={fit.moreRef}
            onSelect={(v) => select?.(v)}
          />
        )}
      </div>
    </div>
  );
}

interface SegmentInfo {
  value: string;
  label: ReactNode;
  /** The label as text when it is a string or number: the remeasure key. */
  text: string;
  disabled: boolean;
}

/** The Segments among the children, in order (D170). The More menu lists them
 * by these props, so Segments are direct children (an array or a map of them
 * counts; a fragment or a wrapper hides them). */
function readSegments(children: ReactNode): SegmentInfo[] {
  const out: SegmentInfo[] = [];
  for (const child of Children.toArray(children)) {
    if (
      !isValidElement<{
        value?: unknown;
        children?: ReactNode;
        disabled?: boolean;
      }>(child)
    )
      continue;
    const { value, children: label, disabled } = child.props;
    if (typeof value !== "string") continue;
    out.push({
      value,
      label,
      text:
        typeof label === "string" || typeof label === "number"
          ? String(label)
          : "",
      disabled: disabled === true,
    });
  }
  return out;
}

interface OverflowState {
  /** How many leading segments show; the rest are in the More menu. */
  shown: number;
  /** The one render that shows everything, unclipped, to be measured. */
  measuring: boolean;
  boxRef: (node: HTMLDivElement | null) => void;
  pillRef: (node: HTMLDivElement | null) => void;
  moreRef: (node: HTMLButtonElement | null) => void;
}

interface Measured {
  widths: number[];
  moreWidth: number;
  chevronExtra: number;
}

const width = (el: Element | null | undefined) =>
  el ? el.getBoundingClientRect().width : 0;
const px = (v: string) => {
  const n = Number.parseFloat(v);
  return Number.isFinite(n) ? n : 0;
};

/** Measures each segment's natural width once per change of labels, size or
 * fonts, then fits on every resize of the outer box from that cache, so a
 * resize never measures (D170). Both run in layout effects, before paint. */
function useSegmentOverflow({
  enabled,
  segments,
  selected,
  groupRef,
  fill,
  remeasureKey,
}: {
  enabled: boolean;
  segments: SegmentInfo[];
  selected: number;
  groupRef: { current: HTMLDivElement | null };
  fill: boolean;
  remeasureKey: string;
}): OverflowState {
  const count = segments.length;
  const [shown, setShown] = useState(count);
  const [measuring, setMeasuring] = useState(true);
  const [fontsTick, setFontsTick] = useState(0);
  const box = useRef<HTMLDivElement | null>(null);
  const pill = useRef<HTMLDivElement | null>(null);
  const more = useRef<HTMLButtonElement | null>(null);
  const measured = useRef<Measured | null>(null);
  const shownRef = useRef(count);
  const live = useRef({ selected, fill });
  live.current = { selected, fill };

  const refit = () => {
    const m = measured.current;
    const boxEl = box.current;
    const pillEl = pill.current;
    if (!m || !boxEl || !pillEl) return;
    const cs = getComputedStyle(pillEl);
    const chrome =
      px(cs.paddingLeft) +
      px(cs.paddingRight) +
      px(cs.borderLeftWidth) +
      px(cs.borderRightWidth);
    const next = fitWithHysteresis(
      {
        widths: m.widths,
        available: width(boxEl) - chrome,
        moreWidth: m.moreWidth,
        chevronExtra: m.chevronExtra,
        selected: live.current.selected,
        fill: live.current.fill,
      },
      shownRef.current,
    );
    shownRef.current = next;
    setShown(next);
  };

  // A change of labels, size or fonts: show everything for one render.
  useLayoutEffect(() => {
    if (enabled) setMeasuring(true);
  }, [enabled, remeasureKey, fontsTick]);

  useLayoutEffect(() => {
    if (!enabled || !measuring) return;
    const segs = Array.from(
      groupRef.current?.querySelectorAll<HTMLElement>("[data-psi-segment]") ??
        [],
    );
    const first = segs[0];
    const segPadding = first
      ? width(first) - width(first.firstElementChild)
      : 0;
    const moreEl = more.current;
    const moreWidth = width(moreEl);
    const moreLabelWidth = width(
      moreEl?.querySelector("[data-psi-more-label]"),
    );
    measured.current = {
      widths: segs.map((el) => width(el)),
      moreWidth,
      chevronExtra: Math.max(0, moreWidth - moreLabelWidth - segPadding),
    };
    shownRef.current = count;
    setMeasuring(false);
    refit();
    // refit reads refs only.
  }, [enabled, measuring, count, groupRef]);

  // The selection or fill moved: the button's width may have changed.
  useLayoutEffect(() => {
    if (enabled && !measuring) refit();
  }, [enabled, selected, fill]);

  useLayoutEffect(() => {
    if (!enabled || typeof ResizeObserver === "undefined" || !box.current)
      return;
    const ro = new ResizeObserver(() => refit());
    ro.observe(box.current);
    return () => ro.disconnect();
  }, [enabled]);

  // A web font that arrives late changes every width.
  useLayoutEffect(() => {
    if (!enabled || typeof document === "undefined" || !document.fonts) return;
    let alive = true;
    void document.fonts.ready.then(() => {
      if (alive) setFontsTick((t) => t + 1);
    });
    return () => {
      alive = false;
    };
  }, [enabled]);

  return {
    shown: !enabled || measuring ? count : Math.min(shown, count),
    measuring: enabled && measuring,
    boxRef: (node) => {
      box.current = node;
    },
    pillRef: (node) => {
      pill.current = node;
    },
    moreRef: (node) => {
      more.current = node;
    },
  };
}

/** The More button and its menu of the segments that did not fit (D170). The
 * button sits after the group, not in it: a radiogroup owns only radios and a
 * tablist only tabs. It is the control's second Tab stop. */
function OverflowMenu({
  moreLabel,
  groupName,
  items,
  selectedValue,
  selectedLabel,
  measuring,
  buttonRef,
  onSelect,
}: {
  moreLabel: string;
  groupName: string | undefined;
  items: SegmentInfo[];
  selectedValue: string;
  selectedLabel: ReactNode | undefined;
  measuring: boolean;
  buttonRef: (node: HTMLButtonElement | null) => void;
  onSelect: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const showsSelected = selectedLabel !== undefined;
  const selectedText = items.find((s) => s.value === selectedValue)?.text;
  // The visible text leads the name (WCAG 2.5.3); "More" follows a moved
  // selection so the button never sounds like a plain option.
  const ariaLabel = showsSelected
    ? `${selectedText || ""}, ${moreLabel}`
    : groupName
      ? `${moreLabel}, ${groupName}`
      : undefined;
  return (
    <Menu
      open={open && !measuring}
      onClose={() => setOpen(false)}
      placement="bottom-end"
      trigger={
        <button
          ref={buttonRef}
          type="button"
          data-psi-segmented-more
          data-selected={showsSelected || undefined}
          aria-label={ariaLabel}
          className={[styles.segment, styles.more].join(" ")}
          onClick={() => setOpen((o) => !o)}
        >
          <span className={styles.label} data-psi-more-label>
            {showsSelected ? selectedLabel : moreLabel}
          </span>
          <IconChevronDown size={16} />
        </button>
      }
    >
      {items.map((s) => (
        <MenuItem
          key={s.value}
          checked={s.value === selectedValue}
          disabled={s.disabled}
          onSelect={() => onSelect(s.value)}
        >
          {s.label}
        </MenuItem>
      ))}
    </Menu>
  );
}
