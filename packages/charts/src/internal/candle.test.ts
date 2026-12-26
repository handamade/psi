import { describe, expect, it } from "vitest";
import { bodyWidth, candleForm, candlePath, candleRoom, crisp, moveOf, type Prices } from "./candle";

/** Places on the value axis, which grow downwards: this one rose. */
const rise: Prices = { high: 10, close: 20, open: 60, low: 80 };
const fall: Prices = { ...rise, open: 20, close: 60 };

describe("the form of a candle (D224)", () => {
  it("is whole from 4px, then a line, then its range", () => {
    expect([20, 3.9999999, 3.9, 2, 1.99, 0].map(candleForm)).toEqual(["candle", "candle", "line", "line", "range", "range"]);
  });
  it("has a body of odd width, from 3 to 17px, with a pixel free before the next", () => {
    for (let slot = 4; slot < 60; slot += 0.25) {
      const width = bodyWidth(slot);
      expect(width % 2).toBe(1);
      expect(width).toBeGreaterThanOrEqual(3);
      expect(width).toBeLessThanOrEqual(17);
      const middles = Array.from({ length: 50 }, (_, i) => crisp(slot * (i + 0.5)));
      for (let i = 1; i < middles.length; i++) expect(middles[i]! - middles[i - 1]! - width).toBeGreaterThanOrEqual(1);
    }
  });
});

it("takes from the padding only what gives every candle its least room (D224)", () => {
  expect(candleRoom(60, 236, 8)).toBe(4);
  expect(candleRoom(59, 236, 8)).toBe(0);
  expect(candleRoom(70, 236, 8)).toBe(0);
});

describe("the path of a candle (D224)", () => {
  it("draws the wick above and below the body, and closes the body", () => {
    expect(candlePath(10, rise, "up", "candle", 8)).toBe("M10.5,10.5V20.5M10.5,60.5V80.5M8.5,20.5H12.5V60.5H8.5Z");
  });
  it("is the same outline for a fall, which the stylesheet fills", () => {
    expect(candlePath(10, fall, "down", "candle", 8)).toBe(candlePath(10, rise, "up", "candle", 8));
  });
  it("has no wick where the price never left the body", () => {
    expect(candlePath(10, { high: 20, close: 20, open: 60, low: 60 }, "up", "candle", 8)).toBe("M8.5,20.5H12.5V60.5H8.5Z");
  });
  it("gives a body that hardly moved 3px, to be hollow in", () => {
    const y = /M8.5,([\d.]+)H12.5V([\d.]+)/.exec(candlePath(10, { high: 10, close: 40, open: 40.3, low: 80 }, "up", "candle", 8))!.slice(1).map(Number);
    expect(y[1]! - y[0]! + 1).toBe(3);
  });
  it("draws an unchanged price as a dash as wide as a body, and one price alone as just the dash", () => {
    expect(candlePath(10, { high: 10, close: 40, open: 40, low: 80 }, "same", "candle", 8)).toBe("M10.5,10.5V80.5M8,40.5H13");
    expect(candlePath(10, { high: 40, close: 40, open: 40, low: 40 }, "same", "candle", 8)).toBe("M10.5,40.5V40.5M8,40.5H13");
  });
  it("as a line is 1px, and 2px where the price fell", () => {
    expect(candlePath(10, rise, "up", "line", 3)).toBe("M10.5,10.5V80.5");
    expect(candlePath(10, fall, "down", "line", 3)).toBe("M10.5,10.5V80.5M11.5,20.5V60.5");
  });
  it("as a range is never shorter than 1px", () => {
    expect(candlePath(10.2, rise, "up", "range", 1)).toBe("M10.2,10.5V80.5");
    expect(candlePath(10.2, { high: 40, close: 40, open: 40, low: 40 }, "same", "range", 1)).toBe("M10.2,40.5V41.5");
  });
  it("covers all four prices when a feed has them out of order", () => {
    expect(candlePath(10, { high: 30, close: 20, open: 60, low: 50 }, "up", "candle", 8)).toBe("M8.5,20.5H12.5V60.5H8.5Z");
  });
});

it("a price rises, falls, or ends where it began", () => {
  expect([[1, 2], [2, 1], [1, 1]].map(([open, close]) => moveOf({ open: open!, close: close!, high: 2, low: 1 }))).toEqual(["up", "down", "same"]);
});

it("a crisp place is the middle of a pixel, at most half a pixel away", () => {
  for (const px of [0, 0.4, 0.5, 0.99, 7.2]) {
    expect(crisp(px) % 1).toBe(0.5);
    expect(Math.abs(crisp(px) - px)).toBeLessThanOrEqual(0.5);
  }
});
