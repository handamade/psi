/** How a candle is drawn, by the room it has (D224): whole, as a line that is thicker where the price fell, or as its range alone. */
export type CandleForm = "candle" | "line" | "range";

/** Which way the price went in one step of time. */
export type Move = "up" | "down" | "same";

/** A candle's numbers, or their places on the value axis. */
export interface Prices {
  open: number;
  high: number;
  low: number;
  close: number;
}

/** From here a body can be hollow: a line each side, one pixel inside, and one to the next candle. */
const CANDLE_ROOM = 4;
/** From here a line of one pixel and one of two can be told apart, with neither on its neighbour. */
const LINE_ROOM = 2;
/** Places come from divisions: 3.9999999 is four. */
const TINY = 1e-6;
const BODY_MAX = 17;
/** Of a body, so that hollow and filled can be told apart when the price has hardly moved. */
const BODY_LEAST = 3;

export function candleForm(slot: number): CandleForm {
  return slot + TINY >= CANDLE_ROOM ? "candle" : slot >= LINE_ROOM ? "line" : "range";
}

/** What the plot takes of the padding at its end, so that `count` candles get their least room: 60 of them in a chart 300px wide need 4px more than it has. */
export function candleRoom(count: number, length: number, padding: number): number {
  const lacks = count * CANDLE_ROOM - length;
  return lacks > 0 && lacks <= padding ? lacks : 0;
}

/** A body's width in whole pixels, odd so that the wick is in its middle, about a quarter of the room left free. Two neighbours on whole pixels can be as close as the room rounded down, and one pixel of that stays free. */
export function bodyWidth(slot: number): number {
  const room = Math.floor(slot + TINY);
  const width = room - Math.max(1, Math.floor(room / 4));
  return Math.max(3, Math.min(BODY_MAX, width % 2 === 0 ? width - 1 : width));
}

export const moveOf = ({ open, close }: Prices): Move => (close > open ? "up" : close < open ? "down" : "same");

/** The middle of a pixel, where a line of one pixel is sharp. */
export const crisp = (px: number): number => Math.round(px - 0.5 + TINY) + 0.5;

/** One candle as one path, drawn with a stroke of 1px: the wick from high to low, broken by the body. A rise is an outline and a fall is the same outline, for the stylesheet to fill; an unchanged price is a dash across the wick. `y` holds the prices' places, which grow downwards. */
export function candlePath(x: number, y: Prices, move: Move, form: CandleForm, slot: number): string {
  // Out of order, as from a faulty feed, it still covers all four.
  const [high, low] = [Math.min(y.open, y.high, y.low, y.close), Math.max(y.open, y.high, y.low, y.close)].map(crisp) as [number, number];
  if (form === "range") return `M${x},${high}V${Math.max(low, high + 1)}`;
  const c = crisp(x);
  let top = crisp(Math.min(y.open, y.close));
  let bottom = crisp(Math.max(y.open, y.close));
  if (form === "line") {
    const wick = `M${c},${high}V${Math.max(low, high + 1)}`;
    return move === "down" ? `${wick}M${c + 1},${top}V${Math.max(bottom, top + 1)}` : wick;
  }
  const half = (bodyWidth(slot) - 1) / 2;
  if (move === "same") return `M${c},${high}V${low}M${c - half - 0.5},${top}H${c + half + 0.5}`;
  // The stroke adds half a pixel at each end.
  const short = BODY_LEAST - 1 - (bottom - top);
  if (short > 0) {
    top -= Math.floor(short / 2);
    bottom += Math.ceil(short / 2);
  }
  const wicks = `${high < top ? `M${c},${high}V${top}` : ""}${low > bottom ? `M${c},${bottom}V${low}` : ""}`;
  return `${wicks}M${c - half},${top}H${c + half}V${bottom}H${c - half}Z`;
}
