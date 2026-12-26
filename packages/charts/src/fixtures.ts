import type { TimeSpan, TypedTable, WeeklyHours } from "./types";

const months = ["2026-01", "2026-02", "2026-03", "2026-04", "2026-05", "2026-06"];

/** Six months of household spending in euro cents; June is still running. */
export const monthlySpend: TypedTable = {
  columns: [
    { key: "month", kind: "time", grain: "month" },
    { key: "rent", kind: "money", currency: "EUR" },
    { key: "food", kind: "money", currency: "EUR" },
    { key: "travel", kind: "money", currency: "EUR" },
    { key: "other", kind: "money", currency: "EUR" },
  ],
  rows: [
    { month: months[0]!, rent: 90000, food: 32000, travel: 0, other: 4000 },
    { month: months[1]!, rent: 90000, food: 34000, travel: 12000, other: 5500 },
    { month: months[2]!, rent: 90000, food: 36000, travel: 60000, other: 6000 },
    { month: months[3]!, rent: 90000, food: 33500, travel: null, other: 9000 },
    { month: months[4]!, rent: 90000, food: 38000, travel: 24000, other: 7000 },
    { month: months[5]!, rent: 90000, food: 18000, travel: 8000, other: 4500 },
  ],
  partial: { rows: [5], current: 5 },
};

/** Money in and out: income is positive, refunds and fees are negative. */
export const negativeFlows: TypedTable = {
  columns: [
    { key: "month", kind: "time", grain: "month" },
    { key: "income", kind: "money", currency: "EUR" },
    { key: "refunds", kind: "money", currency: "EUR" },
    { key: "fees", kind: "money", currency: "EUR" },
  ],
  rows: [
    { month: months[0]!, income: 320000, refunds: -12000, fees: -3000 },
    { month: months[1]!, income: 340000, refunds: -8000, fees: -3500 },
    { month: months[2]!, income: 310000, refunds: -20000, fees: -2500 },
    { month: months[3]!, income: 355000, refunds: -5000, fees: -4000 },
  ],
};

/** One series and the previous period beside it. */
export const singleWithCompare: TypedTable = {
  columns: [
    { key: "month", kind: "time", grain: "month" },
    { key: "spend", kind: "money", currency: "EUR" },
    { key: "previous", kind: "money", currency: "EUR" },
  ],
  rows: [
    { month: months[0]!, spend: 152000, previous: 140000 },
    { month: months[1]!, spend: 161500, previous: 148000 },
    { month: months[2]!, spend: 192000, previous: 151000 },
    { month: months[3]!, spend: 150000, previous: 160000 },
  ],
};

/** Seven count series: one past what colour can tell apart. */
export const sevenSeries: TypedTable = {
  columns: [
    { key: "week", kind: "time", grain: "week" },
    ...["a", "b", "c", "d", "e", "f", "g"].map((key) => ({ key, kind: "count" as const })),
  ],
  rows: [
    { week: "2026-03-02", a: 12, b: 9, c: 7, d: 6, e: 5, f: 3, g: 2 },
    { week: "2026-03-09", a: 14, b: 8, c: 9, d: 5, e: 6, f: 4, g: 1 },
    { week: "2026-03-16", a: 11, b: 10, c: 6, d: 7, e: 4, f: 2, g: 3 },
  ],
};
/** For tests: the box a bar's path covers, read from its M, H, V and Q commands. */
export function pathBox(path: Element): { left: number; right: number; top: number; bottom: number } {
  const xs: number[] = [];
  const ys: number[] = [];
  for (const [, command, args] of path.getAttribute("d")!.matchAll(/([MHVQ])([^MHVQZ]*)/g)) {
    const n = args!.trim().split(/[ ,]+/).map(Number);
    if (command === "H") xs.push(n[0]!);
    else if (command === "V") ys.push(n[0]!);
    else n.forEach((value, i) => (i % 2 ? ys : xs).push(value));
  }
  return { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) };
}

/** Two waves, so a line looks like a price and is the same in every render. */
const wave = (i: number) => Math.sin(i / 14) + 0.25 * Math.sin(i / 2.3);

/** EUR/USD for an hour and a half, a row a minute. */
export const intradayRate: TypedTable = {
  columns: [
    { key: "at", kind: "time", grain: "minute", timeZone: "Europe/London" },
    { key: "eurusd", kind: "rate", decimals: 5 },
  ],
  rows: Array.from({ length: 90 }, (_, i) => ({ at: Date.UTC(2026, 2, 2, 9, i), eurusd: Number((1.0842 + 0.0006 * wave(i)).toFixed(5)) })),
};

/** Four trading days, 08:00 to 17:00, a row an hour. The nights have no rows, and take no room. */
export const hourlyPrices: TypedTable = {
  columns: [
    { key: "at", kind: "time", grain: "hour" },
    { key: "bid", kind: "money", currency: "USD" },
    { key: "ask", kind: "money", currency: "USD" },
  ],
  rows: [2, 3, 4, 5].flatMap((day, d) =>
    Array.from({ length: 10 }, (_, h) => {
      const bid = Math.round(18420 + 90 * wave((d * 10 + h) * 2.2));
      return { at: new Date(Date.UTC(2026, 2, day, 8 + h)).toISOString(), bid, ask: bid + 35 };
    }),
  ),
};

/** Net position by currency. */
export const netPositions: TypedTable = {
  columns: [
    { key: "currency", kind: "label" },
    { key: "net", kind: "count", notation: "short", signed: true },
  ],
  rows: [
    { currency: "EUR", net: 5_000_000 },
    { currency: "GBP", net: -2_250_000 },
    { currency: "JPY", net: 850_000 },
    { currency: "CHF", net: -400_000 },
    { currency: "AUD", net: 1_750_000 },
  ],
};

const HOUR = 3_600_000;

/** A share price on an exchange in London: a week from Friday to Thursday, 08:00 to 16:00, a row an hour, with the volume.
 * No row at night, none at the weekend, and none at noon on Wednesday, when the feed was down. */
export const tradingWeek: TypedTable = {
  columns: [
    { key: "at", kind: "time", grain: "hour", timeZone: "Europe/London", showTimeZone: true },
    { key: "price", kind: "money", currency: "GBP" },
    { key: "volume", kind: "count", notation: "short" },
  ],
  rows: [6, 9, 10, 11, 12].flatMap((day, d) =>
    Array.from({ length: 9 }, (_, h) => ({
      at: Date.UTC(2026, 2, day, 8 + h),
      price: Math.round(2410 + 12 * d + 38 * wave((d * 9 + h) * 1.7)),
      volume: Math.round(420_000 + 260_000 * Math.abs(h - 4) / 4 + 60_000 * wave(d * 9 + h)),
    })).filter((_, h) => !(day === 11 && h === 4)),
  ),
};

/** The nights and the weekend of `tradingWeek`, from the close at 16:30 to the next opening. */
export const tradingWeekClosed: TimeSpan[] = [[6, 9], [9, 10], [10, 11], [11, 12]].map(([shut, open]) => ({
  from: Date.UTC(2026, 2, shut!, 16, 30),
  to: Date.UTC(2026, 2, open!, 8),
}));

/** EUR/USD for 1,000 minutes. */
export const thousandRates: TypedTable = {
  columns: intradayRate.columns,
  rows: Array.from({ length: 1000 }, (_, i) => ({ at: Date.UTC(2026, 2, 2, 5) + (i * HOUR) / 60, eurusd: Number((1.0842 + 0.0011 * wave(i / 7)).toFixed(5)) })),
};

/** Candles that wander like a price and are the same in every render: a small seeded generator, never Math.random. */
function candles(at: (string | number)[], from: number, move: number, decimals: number, seed = 7) {
  let state = seed;
  const next = () => {
    state = (state * 1_103_515_245 + 12_345) % 2_147_483_648;
    return state / 2_147_483_648;
  };
  const written = (n: number) => Number(n.toFixed(decimals));
  let last = from;
  return at.map((t) => {
    const open = last;
    const close = open + (next() + next() - 0.98) * move;
    const high = Math.max(open, close) + next() * move * 0.55;
    const low = Math.min(open, close) - next() * move * 0.55;
    last = close;
    return { at: t, open: written(open), high: written(high), low: written(low), close: written(close) };
  });
}
const priceColumns = (time: Partial<TypedTable["columns"][number]>, decimals: number): TypedTable["columns"] => [
  { key: "at", kind: "time", ...time },
  ...["open", "high", "low", "close"].map((key) => ({ key, kind: "rate" as const, decimals })),
];

/** EUR/USD in 60 steps of five minutes; the last is still running. */
export const fiveMinutes: TypedTable = {
  columns: priceColumns({ grain: "minute", timeZone: "Europe/London", showTimeZone: true }, 5),
  rows: candles(Array.from({ length: 60 }, (_, i) => Date.UTC(2026, 2, 2, 8, i * 5)), 1.0842, 0.00042, 5),
  partial: { rows: [59], current: 59 },
};

/** Weekends, for a column of days. */
export const weekends: WeeklyHours[] = [{ days: [6, 0] }];

/** A share price for every weekday of 2026, but for the exchange's holiday on 25 December, which has no row. */
export const yearOfDays: TypedTable = {
  columns: priceColumns({ grain: "day" }, 2),
  rows: candles(
    Array.from({ length: 365 }, (_, d) => new Date(Date.UTC(2026, 0, 1 + d))).filter((d) => ![0, 6].includes(d.getUTCDay()) && !(d.getUTCMonth() === 11 && d.getUTCDate() === 25)).map((d) => d.toISOString().slice(0, 10)),
    184.2, 4.4, 2, 11,
  ),
};

/** A week by the hour, 08:00 to 16:00 in London, over the weekend on which its clocks go forward. */
export const tradingHours: TypedTable = {
  columns: priceColumns({ grain: "hour", timeZone: "Europe/London", showTimeZone: true }, 2),
  rows: candles([[26, 0], [27, 0], [30, 1], [31, 1]].flatMap(([day, ahead]) => Array.from({ length: 9 }, (_, h) => Date.UTC(2026, 2, day!, 8 + h - ahead!))), 24.1, 0.22, 2, 5),
};

/** Every night from 17:00, and the weekends. */
export const nightsAndWeekends: WeeklyHours[] = [{ from: "17:00", to: "08:00" }, { days: [6, 0] }];

/** Each shape a candle takes: a rise, a fall, hardly a move, none at all, one price only, and a step without prices. */
export const candleShapes: TypedTable = {
  columns: priceColumns({ grain: "day" }, 2),
  rows: [
    ["2026-03-02", 100, 106, 98, 104], ["2026-03-03", 104, 105, 97, 99], ["2026-03-04", 99, 102, 96, 99.1], ["2026-03-05", 99.1, 101, 97, 99],
    ["2026-03-06", 99, 103, 95, 99], ["2026-03-09", 99, 99, 99, 99], ["2026-03-10", null, null, null, null], ["2026-03-11", 100, 107, 100, 107], ["2026-03-12", 107, 107, 101, 101],
  ].map(([at, open, high, low, close]) => ({ at: at!, open: open!, high: high!, low: low!, close: close! })),
};
