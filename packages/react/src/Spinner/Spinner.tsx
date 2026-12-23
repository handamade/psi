import { Children, useEffect, useRef, useState } from "react";
import type { CSSProperties, HTMLAttributes, ReactNode, Ref } from "react";
import { useVoice } from "../internal/announcer/AnnouncerContext.js";
import { spokenText } from "../internal/announcer/spokenText.js";
import { DWELL, WRITE_AFTER } from "../internal/announcer/useLiveRegions.js";
import { BUSY_WORD, useBusyWord } from "../PsiProvider/words.js";
import { Loader } from "./Loader.js";
import styles from "./spinner.module.css";

export interface SpinnerProps extends Omit<HTMLAttributes<HTMLSpanElement>, "aria-label"> {
  /** The visible text beside the loader. Say what is going on: "Reading the
   * card…". A number that counts up is said at each change, so put it outside,
   * or set `announce={false}`. */
  children?: ReactNode;
  /** The text for a screen reader when there are no children: a loader alone
   * says nothing. @default "In progress" */
  label?: string;
  /** Width and height of the loader in px. The text keeps the font around it.
   * @default 16 */
  size?: 12 | 16 | 20 | 24;
  /** False: the text is not announced, only there to be read, as for one of many
   * rows, or inside a live region of your own, which would say it twice. It
   * wins over a `PsiProvider`, which otherwise speaks the line (D180).
   * @default true, or what the PsiProvider says */
  announce?: boolean;
  /** Forwarded ref to the `<span>`. */
  ref?: Ref<HTMLSpanElement>;
}

/** A task is in progress and nobody knows how long it takes (D184): a loader
 * that turns, with a text beside it or a hidden one. It fits in a sentence, a
 * table cell or a `StatusTag`, and takes the colour of the text around it.
 *
 * It says its text to a screen reader once when it appears and again when the
 * text changes. It cannot say how the task ended: announce that yourself, with
 * `useAnnouncer` or a Toast. Under reduced motion the loader stands still. For
 * a button's own action use `Button`'s `busy`, for content on its way
 * `Skeleton`, for a known share `Meter`. The element carries
 * `data-psi-spinner`, a stable hook. */
export function Spinner({ children, label, size = 16, announce, className, style, ref, ...rest }: SpinnerProps) {
  const word = useBusyWord();
  const alone = Children.toArray(children).join("") === "";
  const textRef = useRef<HTMLSpanElement>(null);
  const voice = useVoice(announce);
  const [status, setStatus] = useState("");
  const [text, setText] = useState("");

  // Read from the page after each render, because the children may be any React
  // node, and when it changes without one: a child can hold its own state.
  const read = () => setText(textRef.current ? spokenText(textRef.current) : "");
  useEffect(read);
  useEffect(() => {
    const observer = new MutationObserver(read);
    observer.observe(textRef.current!, { childList: true, subtree: true, characterData: true, attributeFilter: ["aria-label", "aria-hidden"] });
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!text) return;
    voice.say(text);
    if (!voice.ownRegion) return;
    // The same waits as the announcer's: a new region must be known before its
    // text changes, and a line that has been said must not stay to be read twice.
    const write = setTimeout(() => setStatus(text), WRITE_AFTER);
    const over = setTimeout(() => setStatus(""), WRITE_AFTER + DWELL);
    return () => {
      clearTimeout(write);
      clearTimeout(over);
      setStatus("");
    };
  }, [text, voice.ownRegion]);

  return (
    <span
      ref={ref}
      {...rest}
      className={[styles.spinner, size === 12 && styles.size12, alone && styles.alone, className].filter(Boolean).join(" ")}
      style={{ "--_psi-spinner-size": `${size}px`, ...style } as CSSProperties}
      data-psi-spinner=""
    >
      <Loader size={size} />
      <span ref={textRef} className={alone ? "psi-sr-only" : undefined}>
        {alone ? (label ?? word ?? BUSY_WORD) : children}
      </span>
      {voice.ownRegion && (
        <span className="psi-sr-only" aria-live="polite" aria-atomic="true">
          {status}
        </span>
      )}
    </span>
  );
}
