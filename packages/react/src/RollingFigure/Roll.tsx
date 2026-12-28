import { Component, createRef } from "react";
import type { CSSProperties } from "react";
import { passed, turnOf } from "./turns.js";
import type { Cell } from "./turns.js";
import styles from "./rolling-figure.module.css";

interface RollProps {
  text: string;
  /** Null for a missing number. */
  cells: Cell[] | null;
  /** The ten digits of the locale, zero first. */
  digits: readonly string[];
  /** Without its sign: it says which way the digits turn. */
  amount: number;
  /** The format and the settings: a number written another way does not roll. */
  written: string;
}

/** A piece as it is drawn while the figure rolls. Lengths are px, `y` is lines. */
interface Drawn {
  cell: Cell;
  left: number;
  /** Where it starts, from its own place. */
  x: number;
  y: number;
  opacity: number;
  /** For a piece that is no longer in the number: the line it goes to. */
  leaves: number | null;
}

interface Drawing {
  pieces: Drawn[];
  /** Room kept beside the text until a longer number has gone. */
  before: number;
  after: number;
}

/** What was on the page before a change. */
interface Seen {
  left: number;
  right: number;
  top: number;
  pieces: { cell: Cell; x: number; y: number; opacity: number }[];
}

interface RollState {
  text: string;
  drawing: Drawing | null;
}

/** Whether anything may move now. An app's tests run where no element can be asked
 * for its animations (jsdom), and there nothing is laid out either. */
const mayMove = () =>
  typeof Element.prototype.getAnimations === "function" &&
  document.visibilityState !== "hidden" &&
  window.matchMedia?.("(prefers-reduced-motion: no-preference)").matches;

const clamp = (n: number, a: number, b: number) => Math.min(Math.max(n, Math.min(a, b)), Math.max(a, b));

/** The text of a figure, and the digits that turn over it while it changes.
 *
 * A class, because `getSnapshotBeforeUpdate` reads the page before React changes it.
 * Every figure of one update reads there, then every figure reads again in
 * `componentDidUpdate`, and what they draw is written in the update after that: two
 * layouts, however many figures there are. */
export class Roll extends Component<RollProps, RollState, Seen | null> {
  state: RollState = { text: this.props.text, drawing: null };
  private body = createRef<HTMLSpanElement>();
  private real = createRef<HTMLSpanElement>();
  private over = createRef<HTMLSpanElement>();

  /** The digits over an old number go with it, before the new one is measured. */
  static getDerivedStateFromProps({ text }: RollProps, state: RollState): RollState | null {
    return text === state.text ? null : { text, drawing: null };
  }

  getSnapshotBeforeUpdate(before: RollProps, state: RollState): Seen | null {
    const { text, cells, written } = this.props;
    if (before.text === text || !before.cells || !cells || before.written !== written) return null;
    if (!mayMove()) return null;
    const box = this.body.current!.getBoundingClientRect();
    const held = state.drawing ?? { before: 0, after: 0 };
    return {
      left: box.left - held.before,
      right: box.right + held.after,
      top: box.top,
      pieces: state.drawing
        ? state.drawing.pieces.map(({ cell }, i) => {
            const piece = this.over.current!.children[i]!;
            const at = piece.getBoundingClientRect();
            return { cell, x: at.left - box.left + held.before, y: (at.top - box.top) / box.height, opacity: Number(getComputedStyle(piece).opacity) };
          })
        : this.places(before.cells).map((left, i) => ({ cell: before.cells![i]!, x: left - box.left, y: 0, opacity: 1 })),
    };
  }

  componentDidUpdate(before: RollProps, state: RollState, seen: Seen | null) {
    if (seen) {
      const drawing = this.draw(seen, this.props.amount >= before.amount);
      if (drawing) this.setState({ drawing });
    } else if (this.state.drawing && this.state.drawing !== state.drawing) this.wait(this.state.drawing);
  }

  /** The left edge of each piece, from the text the browser has laid out: a currency
   * on either side, a right-to-left page and letter spacing are in it already. */
  private places(cells: readonly Cell[]): number[] {
    const text = this.real.current!.firstChild!;
    const range = document.createRange();
    return cells.map(({ at, text: { length } }) => {
      range.setStart(text, at);
      range.setEnd(text, at + length);
      return range.getBoundingClientRect().left;
    });
  }

  private draw(seen: Seen, grows: boolean): Drawing | null {
    const box = this.body.current!.getBoundingClientRect();
    // Out of sight, or not drawn at all.
    if (!box.width || box.bottom < 0 || box.top > window.innerHeight) return null;
    const cells = this.props.cells!;
    // Above 0 when it got narrower. The text gave or took that at its start, its end
    // or both; anything more is the page moving, which is not the figure's to draw.
    const narrower = seen.right - seen.left - box.width;
    const moved = box.left - seen.left;
    const own = Math.abs(box.top - seen.top) < 1 && Math.abs(moved) < Math.abs(narrower) + 1;
    const start = own ? clamp(moved, 0, narrower) : 0;

    const old = new Map(seen.pieces.map((piece) => [piece.cell.key, piece]));
    const pieces = this.places(cells).map((left, i): Drawn => {
      const cell = cells[i]!;
      const was = old.get(cell.key);
      const place = left - box.left;
      if (!was) return { cell, left: place, x: 0, y: cell.digit === null ? 0 : grows ? 1 : -1, opacity: 0, leaves: null };
      old.delete(cell.key);
      const x = was.x - start - place;
      const y = cell.digit === null || was.cell.digit === null ? 0 : turnOf({ digit: was.cell.digit, off: was.y }, cell.digit, grows);
      return { cell, left: place, x: Math.abs(x) < 0.5 ? 0 : x, y, opacity: was.opacity, leaves: null };
    });
    for (const { cell, x, y, opacity } of old.values()) {
      if (opacity > 0.05) pieces.push({ cell, left: x - start, x: 0, y, opacity, leaves: cell.digit === null ? 0 : grows ? -1 : 1 });
    }
    return { pieces, before: Math.max(0, start), after: Math.max(0, narrower - start) };
  }

  /** The drawing goes when its time is over, or if it never had any: an app's CSS may
   * have taken the animation away. By event, because a page asked for its running
   * animations goes through all of them, once for each figure. */
  private wait(drawing: Drawing) {
    const over = this.over.current!;
    const end = () => this.setState((now) => (now.drawing === drawing ? { drawing: null } : null));
    if (getComputedStyle(over).animationName === "none") return end();
    over.addEventListener("animationend", end);
    over.addEventListener("animationcancel", end);
  }

  render() {
    const { text, digits } = this.props;
    const { drawing } = this.state;
    return (
      <span
        ref={this.body}
        className={drawing ? `${styles.body} ${styles.rolling}` : styles.body}
        style={drawing ? { marginLeft: drawing.before || undefined, marginRight: drawing.after || undefined } : undefined}
      >
        <span ref={this.real} className={styles.text}>{text}</span>
        {drawing && (
          <span ref={this.over} className={styles.over} aria-hidden="true">
            {drawing.pieces.map(({ cell, left, x, y, opacity, leaves }) => {
              // A place that was empty has no digit to turn from.
              const alone = cell.digit === null || leaves !== null || (opacity < 1 && Math.abs(y) <= 1);
              const through = alone ? [] : passed(cell.digit!, y).map((digit) => digits[digit]);
              const cls = [styles.piece, leaves !== null ? styles.leaves : [(x || y) && styles.turns, opacity < 1 && styles.enters]].flat();
              return (
                <span
                  key={cell.key}
                  className={cls.filter(Boolean).join(" ")}
                  style={{ left, "--_x": `${x}px`, "--_y": y, "--_opacity": opacity, "--_to": leaves ?? undefined } as CSSProperties}
                >
                  {cell.text}
                  {through.length > 0 && <span className={y > 0 ? styles.above : styles.below}>{through.join("\n")}</span>}
                </span>
              );
            })}
          </span>
        )}
      </span>
    );
  }
}
