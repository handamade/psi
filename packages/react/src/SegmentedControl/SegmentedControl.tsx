import { Children, createContext, isValidElement, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { HTMLAttributes, KeyboardEvent, ReactNode, Ref } from "react";
import { Count, countText } from "../Count/Count.js";
import type { CountProps } from "../Count/Count.js";
import { Select } from "../Select/Select.js";
import { segmentsFit } from "./fitSegments.js";
import { TabsContext } from "../Tabs/Tabs.js";
import { useRovingStop } from "../Tabs/useRovingStop.js";
import type { RovingEntry } from "../Tabs/useRovingStop.js";
import { useTabsKeyboard } from "../Tabs/useTabsKeyboard.js";
import { FieldContext } from "../Field/Field.js";
import { useGroupWiring } from "../Field/useGroupWiring.js";
import { useMergedRef } from "../internal/useMergedRef.js";
import { useTravellingMark } from "../internal/mark/useTravellingMark.js";
import { segmentMark } from "./segmentMark.js";
import styles from "./segmented.module.css";

export type SegmentedControlSize = 24 | 32 | 40;

/** What a SegmentedControl does when its container is narrower than its
 * labels (D170). */
export type SegmentedControlOverflow = "truncate" | "select";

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
  /** Height in px. Without it, 32, or 24 under data-psi-density="compact" (D174).
   * Changed in 0.46.0: without `size` its `data-size` reads `"default"` (it was
   * `"32"`), and at 24 the outline is an inset ring with no inner padding, so
   * segments are 24 tall; 32 and 40 look as before. @default 32 */
  size?: SegmentedControlSize;
  /** Stretch to the container and give every segment an equal share. Without
   * it the control is as wide as its labels, and truncates them when its
   * container is narrower. @default false */
  fill?: boolean;
  /** What happens when the container is narrower than the labels (D170).
   * `"truncate"`: every label truncates with an ellipsis. `"select"`: the
   * whole control becomes a `Select` of the same options, value and name, and
   * comes back once the labels fit again; measured against the container,
   * not the screen. For the radio group only: inside `Tabs` it truncates, and
   * development builds warn. With `"select"` the control takes its
   * container's width and draws the pill at its start; `className`,
   * `style` and `hidden` go on that outer box, everything else (the ARIA props, `ref`) on
   * the group. Segment labels must be text, since an `<option>` holds only text;
   * a `count` that is a `Count`, a number or text joins it (D213). A count is
   * never cut, so segments with counts need `"select"` in a container that can
   * get very narrow; with `"truncate"` they run out of it.
   * @default "truncate" */
  overflow?: SegmentedControlOverflow;
  /** Accessible name for the group: the radio group, or the tab list inside
   * `Tabs`. A radio group in a Field is named by the Field's label instead. */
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
 * nothing.
 *
 * As a radio group it can sit in a `Field` (D191), which gives it its name,
 * message, `aria-invalid` and `aria-required`, also while it is a `Select`. Its
 * `id` stays yours. A tab list takes nothing from a Field.
 *
 * Changed in 0.47.0: in a Field with a label, that label names it and wins over
 * your `aria-label`. In a right-to-left page Arrow Left moves to the next
 * segment and Arrow Right to the previous one.
 *
 * Changed in 0.51.0: the pill travels to a new segment (D230). It was simply
 * there. The value and the focus change at once, as before. For those 350ms
 * the track holds a picture of the segments, `aria-hidden` and `inert`: find a
 * segment by role, not by its text. To have it as it was, set
 * `--psi-motion-settle-duration: 0s` on it. A track that is not
 * opaque, or has a gradient or a picture, does the same: the labels would show
 * through. */
export function SegmentedControl({
  value,
  onValueChange,
  size,
  fill = false,
  overflow = "truncate",
  children,
  className,
  style,
  hidden,
  onKeyDown,
  ref,
  ...rest
}: SegmentedControlProps) {
  // D132: `value` decides. Given, the control is a radio group wherever it is
  // (a setting beside a tab list included). Left out, it is the tab list of
  // the Tabs it sits in. A TabPanel hides its Tabs from its content, so a
  // control in a panel never takes itself for that tab set's list.
  const standalone = value !== undefined || onValueChange !== undefined;
  const ctxTabs = useContext(TabsContext);
  const tabs = standalone ? null : ctxTabs;
  const inTabs = tabs !== null;
  const innerRef = useRef<HTMLDivElement | null>(null);
  const setRef = useMergedRef(innerRef, ref);
  // D170: a Select stands in for a radio group only; a tab list keeps its role.
  const selectMode = overflow === "select" && !inTabs;
  const warnTabs = overflow === "select" && inTabs;
  useEffect(() => {
    if (warnTabs && process.env.NODE_ENV !== "production") {
      console.warn(
        'Psi SegmentedControl: overflow="select" applies to the radio group only. Inside Tabs ' +
          "the control is a tab list, which a Select cannot stand in for, so it truncates.",
      );
    }
  }, [warnTabs]);
  const segments = readSegments(children);
  const fit = useCollapse({
    enabled: selectMode,
    groupRef: innerRef,
    fill,
    remeasureKey: `${size ?? "default"}|${fill}|${segments.map((s) => `${s.value}\u0000${s.text}`).join("\u0001")}`,
  });

  // D191: a setting in a form row. A tab list is not a Field's control.
  const fieldContext = useContext(FieldContext);
  const focusStop = () => innerRef.current?.querySelector<HTMLElement>('[data-psi-segment][tabindex="0"]')?.focus();
  const wiring = useGroupWiring("SegmentedControl", inTabs ? {} : rest, inTabs ? undefined : focusStop);
  const invalid = wiring["aria-invalid"];
  const field = inTabs
    ? undefined
    : {
        "aria-label": wiring["aria-label"],
        "aria-labelledby": wiring["aria-labelledby"],
        "aria-describedby": wiring["aria-describedby"],
        "aria-invalid": wiring["aria-invalid"],
        "aria-required": wiring.required || rest["aria-required"],
      };

  const own = useRovingStop(value ?? "", "SegmentedControl", "segment");
  useTravellingMark(innerRef, segmentMark);

  const select = inTabs ? tabs.onValueChange : onValueChange;
  const handleKeyDown = useTabsKeyboard({
    listRef: innerRef,
    orientation: inTabs ? "horizontal" : "both",
    onValueChange: (v) => select?.(v),
    itemSelector: "[data-psi-segment]",
    // A radio group skips a disabled segment, as native radios do; a tab list
    // reaches it without selecting it, as Tabs does (D131).
    skipDisabled: !inTabs,
  });

  const ctx = useMemo<SegmentedContextValue | null>(() => {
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

  const group = (
    <div
      {...rest}
      {...field}
      ref={setRef}
      role={inTabs ? "tablist" : "radiogroup"}
      aria-orientation={inTabs ? "horizontal" : undefined}
      hidden={selectMode ? (fit.collapsed && !fit.measuring) || undefined : hidden}
      data-size={size ?? "default"}
      data-fill={fill || undefined}
      data-measuring={fit.measuring || undefined}
      style={selectMode ? undefined : style}
      className={[styles.root, styles[size === undefined ? "sizeDefault" : `size${size}`], fill && styles.fill, !selectMode && className]
        .filter(Boolean)
        .join(" ")}
      onKeyDown={(e: KeyboardEvent<HTMLDivElement>) => {
        onKeyDown?.(e);
        if (!e.defaultPrevented) handleKeyDown(e);
      }}
    >
      <SegmentedContext.Provider value={ctx}>{children}</SegmentedContext.Provider>
    </div>
  );

  if (!selectMode) return group;

  const matched = segments.some((s) => s.value === ctx.value);
  return (
    <div
      ref={fit.boxRef}
      data-psi-segmented-overflow
      className={[styles.overflowBox, fill && styles.fill, className].filter(Boolean).join(" ")}
      style={style}
      hidden={hidden}
    >
      {group}
      {fit.collapsed && (
        // In a Field the Select is its control: it takes the id, the message and
        // the state. In a group Field those are the fieldset's, so it is given
        // only the state (D191).
        <FieldContext.Provider value={fieldContext?.group ? null : fieldContext}>
          <Select
            ref={fit.selectRef}
            size={size}
            error={invalid !== undefined && invalid !== false && invalid !== "false"}
            aria-invalid={invalid}
            aria-required={rest["aria-required"]}
            // Named once (D191): in a Field its <label for> does it, so only a
            // name of the caller's is passed on. The Select joins the message.
            aria-label={wiring.named ? undefined : rest["aria-label"]}
            aria-labelledby={wiring.named ? undefined : rest["aria-labelledby"]}
            aria-describedby={rest["aria-describedby"]}
            value={ctx.value}
            onChange={(e) => ctx.onValueChange(e.target.value)}
            className={styles.collapsed}
            data-psi-segmented-select
          >
            {/* A value that matches no segment selects nothing, as the radio group does. */}
            {!matched && <option value={ctx.value} disabled hidden />}
            {segments.map((s) => (
              <option key={s.value} value={s.value} disabled={s.disabled}>
                {s.text}
              </option>
            ))}
          </Select>
        </FieldContext.Provider>
      )}
    </div>
  );
}

interface SegmentInfo {
  value: string;
  /** The label and the count as text, for an `<option>` and the remeasure key. */
  text: string;
  disabled: boolean;
}

/** A Segment's count as an `<option>` can say it (D213): nothing for what is
 * neither a Count nor text. */
function countWords(count: ReactNode): string {
  if (typeof count === "string" || typeof count === "number") return String(count);
  if (!isValidElement<CountProps>(count) || count.type !== Count) return "";
  return count.props.label || countText(count.props.value, count.props.max);
}

/** The Segments among the children, in order (D170). The Select lists them by
 * these props, so Segments are direct children (an array or a map of them
 * counts; a fragment or a wrapper hides them). */
function readSegments(children: ReactNode): SegmentInfo[] {
  const out: SegmentInfo[] = [];
  for (const child of Children.toArray(children)) {
    if (!isValidElement<{ value?: unknown; children?: ReactNode; count?: ReactNode; disabled?: boolean }>(child)) continue;
    const { value, children: label, count, disabled } = child.props;
    if (typeof value !== "string") continue;
    const text = typeof label === "string" || typeof label === "number" ? String(label) : "";
    out.push({
      value,
      text: [text || value, countWords(count)].filter(Boolean).join(" "),
      disabled: disabled === true,
    });
  }
  return out;
}

const width = (el: Element | null | undefined) => (el ? el.getBoundingClientRect().width : 0);
const px = (v: string) => {
  const n = Number.parseFloat(v);
  return Number.isFinite(n) ? n : 0;
};

/** Whether the control has collapsed into its Select (D170). The segments'
 * natural widths are measured once per change of labels, size, fill or fonts,
 * in one render that shows them unclipped; a ResizeObserver on the outer box
 * then re-fits from that cache, so a resize never measures. Both run in layout
 * effects, before paint. Focus inside the control follows it across a switch.
 * The Select stays mounted while the segments are measured again: unmounting it
 * for that render would drop focus to the body. */
function useCollapse({
  enabled,
  groupRef,
  fill,
  remeasureKey,
}: {
  enabled: boolean;
  groupRef: { current: HTMLDivElement | null };
  fill: boolean;
  remeasureKey: string;
}) {
  const [collapsed, setCollapsed] = useState(false);
  const [measuring, setMeasuring] = useState(enabled);
  const [fontsTick, setFontsTick] = useState(0);
  const box = useRef<HTMLDivElement | null>(null);
  const select = useRef<HTMLSelectElement | null>(null);
  const widths = useRef<number[] | null>(null);
  const chrome = useRef(0);
  const collapsedRef = useRef(false);
  const fillRef = useRef(fill);
  fillRef.current = fill;
  const moveFocus = useRef(false);

  const refit = () => {
    // Not laid out: `hidden`, or in a panel that is. Keep the form it has.
    if (!box.current || width(box.current) === 0) return;
    // Nothing could be measured while it was hidden, so measure now (D182).
    if (!widths.current) return setMeasuring(true);
    const next = !segmentsFit(widths.current, width(box.current) - chrome.current, {
      fill: fillRef.current,
      collapsed: collapsedRef.current,
    });
    if (next === collapsedRef.current) return;
    moveFocus.current = box.current.contains(document.activeElement);
    collapsedRef.current = next;
    setCollapsed(next);
  };

  // A change of labels, size, fill or fonts: show the segments for one render.
  useLayoutEffect(() => {
    if (enabled) setMeasuring(true);
  }, [enabled, remeasureKey, fontsTick]);

  useLayoutEffect(() => {
    if (!enabled || !measuring) return;
    const group = groupRef.current;
    const segs = Array.from(group?.querySelectorAll<HTMLElement>("[data-psi-segment]") ?? []);
    widths.current = width(box.current) === 0 ? null : segs.map((el) => width(el));
    if (group) {
      const cs = getComputedStyle(group);
      chrome.current = px(cs.paddingLeft) + px(cs.paddingRight) + px(cs.borderLeftWidth) + px(cs.borderRightWidth);
    }
    setMeasuring(false);
    if (widths.current) refit();
    // refit reads refs only; groupRef is stable.
  }, [enabled, measuring, groupRef]);

  useLayoutEffect(() => {
    if (!enabled || typeof ResizeObserver === "undefined" || !box.current) return;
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

  // Focus was inside the control when it switched: keep it there, on the
  // Select, or on the segment that holds the group's tab stop.
  useLayoutEffect(() => {
    if (!moveFocus.current) return;
    moveFocus.current = false;
    if (collapsed) select.current?.focus();
    else groupRef.current?.querySelector<HTMLElement>('[data-psi-segment][tabindex="0"]')?.focus();
  }, [collapsed, groupRef]);

  return {
    collapsed: enabled && collapsed,
    measuring: enabled && measuring,
    boxRef: (node: HTMLDivElement | null) => {
      box.current = node;
    },
    selectRef: (node: HTMLSelectElement | null) => {
      select.current = node;
    },
  };
}
