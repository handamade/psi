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

/** What was on the page before a change. Lengths are the figure's own px, but `left`
 * is the window's. */
interface Seen {
  amount: number;
  left: number;
  width: number;
  holder: Holder;
  pieces: { cell: Cell; x: number; y: number; opacity: number }[];
}

/** The box whose lines the figure stands in. */
interface Holder {
  element: Element;
  width: number;
}

interface RollState {
  text: string;
  drawing: Drawing | null;
}

const mayMove = () =>
  document.visibilityState !== "hidden" &&
  window.matchMedia?.("(prefers-reduced-motion: no-preference)").matches;

/** How many of the window's px one of the element's own is: an ancestor may be scaled. */
const scaleOf = (element: Element, width: number) => width / parseFloat(getComputedStyle(element).width);

function holderOf(figure: Element): Holder {
  // The figure is an inline-block unless an app made it something else.
  let element = getComputedStyle(figure).display === "inline-block" ? figure.parentElement! : figure;
  while (element.parentElement && /^(inline|contents)$/.test(getComputedStyle(element).display)) element = element.parentElement;
  return { element, width: element.getBoundingClientRect().width };
}

/** Where in its line a figure stands: 0 at the left, 1 at the right, 0.5 in the middle.
 * Null when the lines are not what places it: in a flex box or a grid, or in a box
 * that is as wide as its text and got another width with it. */
function standsAt({ element, width }: Holder): number | null {
  const { display, textAlign, direction } = getComputedStyle(element);
  if (/flex|grid/.test(display) || Math.abs(element.getBoundingClientRect().width - width) > 0.5) return null;
  if (textAlign.endsWith("center")) return 0.5;
  const right = textAlign.endsWith("right") || (textAlign.endsWith("left") ? false : (direction === "rtl") !== (textAlign === "end"));
  return right ? 1 : 0;
}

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
  /** What a drawing starts from, until that drawing is there. */
  private unseen: Seen | null = null;

  /** The digits over an old number go with it, before the new one is measured. */
  static getDerivedStateFromProps({ text }: RollProps, state: RollState): RollState | null {
    return text === state.text ? null : { text, drawing: null };
  }

  /** Hidden by a Suspense or an Activity and shown again, it is not halfway any more. */
  componentDidMount() {
    if (this.state.drawing) this.setState({ drawing: null });
  }

  getSnapshotBeforeUpdate(before: RollProps, state: RollState): Seen | null {
    const { text, cells, written } = this.props;
    if (before.text === text) return null;
    // Two changes before the page was drawn: the reader has seen the first of the three.
    const unseen = this.unseen;
    this.unseen = null;
    const body = this.body.current;
    // Without one it is hidden, by a Suspense or an Activity.
    if (!body || !before.cells || !cells || before.written !== written || !mayMove()) return null;
    if (unseen) return unseen;
    const box = body.getBoundingClientRect();
    // Not laid out, or struck: the line is drawn with the text, and would go with it.
    if (!box.width || body.closest(".psi-struck")) return null;
    const scale = scaleOf(body, box.width);
    const held = state.drawing ?? { before: 0, after: 0 };
    const pieces = state.drawing
      ? state.drawing.pieces.map(({ cell }, i) => {
          const piece = this.over.current!.children[i]!;
          const at = piece.getBoundingClientRect();
          return { cell, x: (at.left - box.left) / scale + held.before, y: (at.top - box.top) / box.height, opacity: Number(getComputedStyle(piece).opacity) };
        })
      : this.places(before, box.left, scale)?.map((x, i) => ({ cell: before.cells![i]!, x, y: 0, opacity: 1 }));
    return pieces
      ? {
          amount: before.amount,
          left: box.left - held.before * scale,
          width: box.width / scale + held.before + held.after,
          holder: holderOf(body.parentElement!),
          pieces,
        }
      : null;
  }

  componentDidUpdate(before: RollProps, state: RollState, seen: Seen | null) {
    if (seen) {
      const drawing = this.draw(seen);
      if (drawing) {
        this.unseen = seen;
        this.setState({ drawing });
      }
    } else if (this.state.drawing && this.state.drawing !== state.drawing) {
      this.unseen = null;
      this.wait(this.state.drawing);
    }
  }

  /** How far each piece is from the left edge, from the text the browser has laid out: a
   * currency on either side, a right-to-left page and letter spacing are in it already.
   * Null when the text is no longer React's, as when the browser has translated it. */
  private places({ text, cells }: RollProps, left: number, scale: number): number[] | null {
    const node = this.real.current!.firstChild as Text | null;
    if (node?.data !== text) return null;
    const range = document.createRange();
    return cells!.map(({ at, text: { length } }) => {
      range.setStart(node, at);
      range.setEnd(node, at + length);
      return (range.getBoundingClientRect().left - left) / scale;
    });
  }

  private draw(seen: Seen): Drawing | null {
    const body = this.body.current!;
    const box = body.getBoundingClientRect();
    // Out of sight, or not drawn at all.
    if (!box.width || box.bottom < 0 || box.top > window.innerHeight) return null;
    const scale = scaleOf(body, box.width);
    const places = this.places(this.props, box.left, scale);
    if (!places) return null;
    const cells = this.props.cells!;
    const grows = this.props.amount >= seen.amount;
    // Above 0 when it got narrower. The text gave or took that at its start, its end or
    // both. Where no line says which, its own movement does, and one that is too far for
    // that is the page's, which is not the figure's to draw.
    const narrower = seen.width - box.width / scale;
    const moved = (box.left - seen.left) / scale;
    const share = standsAt(seen.holder) ?? (Math.abs(moved) < Math.abs(narrower) + 1 ? Math.min(Math.max(moved / (narrower || 1), 0), 1) : 0);
    const start = share * narrower;

    const old = new Map(seen.pieces.map((piece) => [piece.cell.key, piece]));
    const pieces = places.map((place, i): Drawn => {
      const cell = cells[i]!;
      const was = old.get(cell.key);
      if (!was) return { cell, left: place, x: 0, y: cell.digit === null ? 0 : grows ? 1 : -1, opacity: 0, leaves: null };
      old.delete(cell.key);
      const x = was.x - start - place;
      const y = cell.digit === null || was.cell.digit === null ? 0 : turnOf({ digit: was.cell.digit, off: was.y }, cell.digit, grows);
      return { cell, left: place, x: Math.abs(x) < 0.5 ? 0 : x, y, opacity: was.opacity, leaves: null };
    });
    for (const { cell, x, y, opacity } of old.values()) {
      if (opacity > 0.05) pieces.push({ cell, left: x - start, x: 0, y, opacity, leaves: cell.digit === null ? 0 : y + (grows ? -1 : 1) });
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
              const alone = cell.digit === null || (opacity < 1 && Math.abs(y) <= 1);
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
