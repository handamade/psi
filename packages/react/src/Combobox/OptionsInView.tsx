import { useEffect, useImperativeHandle, useRef } from "react";
import type { CSSProperties, HTMLAttributes, ReactNode, Ref } from "react";
import type { ComboboxOption } from "./types.js";
import { useRowsInView } from "../internal/rowsInView/useRowsInView.js";
import styles from "./combobox.module.css";

/** px of an option, with one line and with two. The style sheet's word is measured as
 * soon as the list shows. */
const ONE_LINE = 36;
const TWO_LINES = 52;

/** Options drawn past the view on either side: as many as the list shows at its highest,
 * 320px, with the lowest option, 28px, and two to spare. WebKit scrolls first and says so afterwards, and
 * with fewer a quick wheel shows an empty place for a frame. */
const PAST_VIEW = 14;

const EVEN = "data-psi-combobox-even";

const drawnIn = (root: HTMLElement): HTMLElement[] => [...root.querySelectorAll<HTMLElement>(":scope > [role=option]")];

/** What the style sheet says of an option's height, which the density changes. */
const ruleIn = (root: HTMLElement): string => {
  const style = getComputedStyle(root);
  return `${style.lineHeight} ${style.getPropertyValue("--psi-combobox-option-padding-block")} ${root.className}`;
};

export interface OptionsInViewHandle {
  /** The list has opened, or the highlight has moved: measures what shows, and
   * scrolls to the option at `index`; -1 for none. */
  show: (index: number, opens: boolean) => void;
}

interface OptionsInViewProps extends HTMLAttributes<HTMLDivElement> {
  options: ComboboxOption[];
  /** The highlighted option, which stays drawn wherever the view is; -1 for none. */
  active: number;
  /** Some option of the whole list has a second line, so each has the room of two. */
  twoLines: boolean;
  /** The app draws options, of any height. */
  ownDrawing: boolean;
  draw: (option: ComboboxOption, index: number) => ReactNode;
  handle: Ref<OptionsInViewHandle>;
}

/** The listbox of a Combobox with `manyOptions` (D226): the options in view, the
 * highlighted one, and the room of the others. */
export function OptionsInView({ options, active, twoLines, ownDrawing, draw, handle, className, ...rest }: OptionsInViewProps) {
  const root = useRef<HTMLDivElement>(null);
  const { places, size, uneven, settle } = useRowsInView({
    root,
    count: options.length,
    estimate: twoLines ? TWO_LINES : ONE_LINE,
    drawnIn,
    ruleIn,
    evenBy: EVEN,
    kept: active,
    overscan: PAST_VIEW,
  });

  useImperativeHandle(handle, () => ({
    show(index, opens) {
      const el = root.current;
      if (!el) return;
      const list = el.parentElement!.parentElement!;
      const top = list.scrollTop;
      // The heights first, or the place that is scrolled to is another one.
      settle();
      // New heights keep what is in view where it was. Nobody has seen this list yet.
      if (opens) list.scrollTop = top;
      if (index < 0) return;
      el.querySelector(`:scope > [aria-posinset="${index + 1}"]`)?.scrollIntoView?.({ block: "nearest" });
      settle();
    },
  }), [settle]);

  const warned = useRef(false);
  useEffect(() => {
    if (process.env.NODE_ENV === "production" || !ownDrawing || !uneven || warned.current) return;
    warned.current = true;
    console.warn(
      "Psi Combobox: with `manyOptions` every option is as high as the highest one that has been drawn, and `renderOption` draws them in different heights. Give all of them one height, or the others move apart when a higher one comes into view.",
    );
  }, [ownDrawing, uneven]);

  const drawn: ReactNode[] = [];
  let next = 0;
  const gap = (key: string, count: number) => <div key={key} aria-hidden="true" style={{ blockSize: count * size }} />;
  for (const place of places) {
    if (place > next) drawn.push(gap(next === 0 ? "above" : "between", place - next));
    drawn.push(draw(options[place], place));
    next = place + 1;
  }
  if (options.length > next) drawn.push(gap("below", options.length - next));

  return (
    // It keeps the height: while options are exchanged the gaps are out of the page for a
    // moment, and WebKit would scroll back into what is left. Not a height of the listbox
    // itself, whose own one tells when the options get another.
    <div style={{ minBlockSize: options.length * size }}>
      <div
        {...rest}
        ref={root}
        className={[className, styles.inView, twoLines && styles.twoLines].filter(Boolean).join(" ")}
        style={uneven ? ({ "--_psi-combobox-option-height": `${size}px` } as CSSProperties) : undefined}
        {...{ [EVEN]: uneven ? "" : undefined }}
      >
        {drawn}
      </div>
    </div>
  );
}
