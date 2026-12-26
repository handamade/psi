import { CandlestickChart, type TypedTable } from "@handamade/psi-charts";

/** Two hours in steps of five minutes. The last step is still running. */
const quotes: TypedTable = {
  columns: [
    { key: "at", kind: "time", grain: "minute", timeZone: "Europe/London", showTimeZone: true },
    { key: "open", kind: "rate", decimals: 5 },
    { key: "high", kind: "rate", decimals: 5 },
    { key: "low", kind: "rate", decimals: 5 },
    { key: "close", kind: "rate", decimals: 5 },
  ],
  rows: [
    { at: "2026-03-02T09:00Z", open: 1.08420, high: 1.08430, low: 1.08415, close: 1.08425 },
    { at: "2026-03-02T09:05Z", open: 1.08425, high: 1.08446, low: 1.08421, close: 1.08437 },
    { at: "2026-03-02T09:10Z", open: 1.08437, high: 1.08484, low: 1.08436, close: 1.08475 },
    { at: "2026-03-02T09:15Z", open: 1.08475, high: 1.08483, low: 1.08462, close: 1.08463 },
    { at: "2026-03-02T09:20Z", open: 1.08463, high: 1.08476, low: 1.08458, close: 1.08472 },
    { at: "2026-03-02T09:25Z", open: 1.08472, high: 1.08534, low: 1.08456, close: 1.08525 },
    { at: "2026-03-02T09:30Z", open: 1.08525, high: 1.08540, low: 1.08520, close: 1.08533 },
    { at: "2026-03-02T09:35Z", open: 1.08533, high: 1.08568, low: 1.08513, close: 1.08566 },
    { at: "2026-03-02T09:40Z", open: 1.08566, high: 1.08580, low: 1.08554, close: 1.08577 },
    { at: "2026-03-02T09:45Z", open: 1.08577, high: 1.08583, low: 1.08577, close: 1.08577 },
    { at: "2026-03-02T09:50Z", open: 1.08577, high: 1.08578, low: 1.08553, close: 1.08572 },
    { at: "2026-03-02T09:55Z", open: 1.08572, high: 1.08580, low: 1.08556, close: 1.08558 },
    { at: "2026-03-02T10:00Z", open: 1.08558, high: 1.08593, low: 1.08544, close: 1.08586 },
    { at: "2026-03-02T10:05Z", open: 1.08586, high: 1.08596, low: 1.08561, close: 1.08561 },
    { at: "2026-03-02T10:10Z", open: 1.08561, high: 1.08567, low: 1.08541, close: 1.08546 },
    { at: "2026-03-02T10:15Z", open: 1.08546, high: 1.08567, low: 1.08543, close: 1.08566 },
    { at: "2026-03-02T10:20Z", open: 1.08566, high: 1.08604, low: 1.08564, close: 1.08600 },
    { at: "2026-03-02T10:25Z", open: 1.08600, high: 1.08640, low: 1.08598, close: 1.08631 },
    { at: "2026-03-02T10:30Z", open: 1.08631, high: 1.08650, low: 1.08625, close: 1.08650 },
    { at: "2026-03-02T10:35Z", open: 1.08650, high: 1.08667, low: 1.08644, close: 1.08662 },
    { at: "2026-03-02T10:40Z", open: 1.08662, high: 1.08675, low: 1.08638, close: 1.08643 },
    { at: "2026-03-02T10:45Z", open: 1.08643, high: 1.08676, low: 1.08640, close: 1.08672 },
    { at: "2026-03-02T10:50Z", open: 1.08672, high: 1.08693, low: 1.08671, close: 1.08691 },
    { at: "2026-03-02T10:55Z", open: 1.08691, high: 1.08692, low: 1.08656, close: 1.08665 },
  ],
  partial: { rows: [23], current: 23 },
};

export default function CandlestickChartBasic() {
  return <CandlestickChart data={quotes} label="EUR/USD (London)" x="at" locale="en-GB" />;
}
