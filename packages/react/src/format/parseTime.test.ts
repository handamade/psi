import { describe, expect, it } from "vitest";
import { formatValue } from "./formatValue.js";
import type { ValueFormat } from "./formatValue.js";
import { parseTime } from "./parseTime.js";

const L = "en-GB";
const time = (value: string | number, more: Partial<ValueFormat> = {}, formats?: Parameters<typeof formatValue>[2]) =>
  formatValue(value, { kind: "time", ...more }, formats ?? L);

describe("a date", () => {
  it("is written at its own grain, or the column's", () => {
    expect(time("2026")).toBe("2026");
    expect(time(2026)).toBe("2026");
    expect(time("2026-03")).toBe("Mar 2026");
    expect(time("2026-03-02")).toBe("2 Mar 2026");
    expect(time("2026-03-02", { grain: "week" })).toBe("2 Mar 2026");
    expect(time("2026-03-02", { grain: "month" })).toBe("Mar 2026");
  });
  it("never moves, whatever the zone", () => {
    expect(time("2026-03-02", { timeZone: "Pacific/Honolulu" })).toBe("2 Mar 2026");
    expect(time("2026-03-02", { timeZone: "Pacific/Auckland" })).toBe("2 Mar 2026");
  });
  it("one that does not exist cannot be read", () => {
    for (const bad of ["2026-02-30", "2026-13", "2026-03-02T25:00", "2026-03-02T10:61", "10:30", "March"]) expect(time(bad)).toBe("–");
  });
});

describe("a time", () => {
  it("is written to its grain", () => {
    expect(time("2026-03-02T14:05")).toBe("2 Mar 2026, 14:05");
    expect(time("2026-03-02T14:05:09")).toBe("2 Mar 2026, 14:05:09");
    expect(time("2026-03-02T14:05:09.123", { grain: "minute" })).toBe("2 Mar 2026, 14:05");
    expect(time("2026-03-02 14:00", { grain: "hour" })).toBe("2 Mar 2026, 14:00");
    expect(time("2026-03-02T00:05")).toBe("2 Mar 2026, 00:05");
  });
  it("follows the locale's clock", () => {
    expect(time("2026-03-02T14:05", {}, "en-US").replace(/\u202f/g, " ")).toBe("Mar 2, 2026, 2:05 PM");
    expect(time("2026-03-02T09:05", {}, "de")).toContain("09:05");
  });
  it("without an offset is printed as written, whatever the zone", () => {
    expect(time("2026-03-02T14:05", { timeZone: "America/New_York" })).toBe("2 Mar 2026, 14:05");
  });
  it("with one is an instant: the column's zone, then the app's, then UTC", () => {
    expect(time("2026-03-02T14:05Z")).toBe("2 Mar 2026, 14:05");
    expect(time("2026-03-02T14:05+02:00")).toBe("2 Mar 2026, 12:05");
    expect(time("2026-03-02T14:05-0530")).toBe("2 Mar 2026, 19:35");
    expect(time("2026-03-02T14:05Z", { timeZone: "Asia/Kolkata" })).toBe("2 Mar 2026, 19:35");
    expect(time("2026-03-02T14:05Z", {}, { locale: L, timeZone: "America/New_York" })).toBe("2 Mar 2026, 09:05");
    expect(time("2026-03-02T14:05Z", { timeZone: "Asia/Tokyo" }, { locale: L, timeZone: "America/New_York" })).toBe("2 Mar 2026, 23:05");
  });
  it("may be milliseconds since 1970", () => {
    const at = Date.UTC(2026, 2, 2, 23, 30, 5);
    expect(time(at)).toBe("2 Mar 2026, 23:30:05");
    expect(time(at, { grain: "minute", timeZone: "Europe/Helsinki" })).toBe("3 Mar 2026, 01:30");
    expect(time(at, { grain: "day", timeZone: "Europe/Helsinki" })).toBe("3 Mar 2026");
  });
  it("reads the first years as themselves, and nothing before them", () => {
    const first = -62135596800000;
    expect(time(first)).toBe("1 Jan 1, 00:00:00");
    expect(time("0001-01-01T00:00:00Z")).toBe("1 Jan 1, 00:00:00");
    expect(time(first, { timeZone: "America/New_York" })).toBe("–");
    expect(time(first, { timeZone: "Asia/Tokyo", grain: "day" })).toBe("1 Jan 1");
    expect(time("0000-01-01")).toBe("–");
  });
  it("cannot read an offset no clock has, or an instant past the last one", () => {
    for (const bad of ["2026-03-02T14:05+99:99", "2026-03-02T14:05+25:00", "2026-03-02T14:05+02:60"]) expect(time(bad)).toBe("–");
    expect(time(8.64e15, { timeZone: "Asia/Tokyo" })).toBe("–");
  });
  it("follows a clock change", () => {
    const berlin = { grain: "minute", timeZone: "Europe/Berlin" } as const;
    expect(time("2026-03-29T00:59Z", berlin)).toBe("29 Mar 2026, 01:59");
    expect(time("2026-03-29T01:00Z", berlin)).toBe("29 Mar 2026, 03:00");
    expect(time("2026-10-25T00:59Z", berlin)).toBe("25 Oct 2026, 02:59");
    expect(time("2026-10-25T01:00Z", berlin)).toBe("25 Oct 2026, 02:00");
  });
  it("a zone that does not exist throws, since it is code and not data", () => {
    expect(() => time("2026-03-02T14:05Z", { timeZone: "Mars/Base" })).toThrow(/Mars\/Base/);
  });
});

describe("parseTime", () => {
  it("gives the grain and the clock as if it were UTC", () => {
    expect(parseTime("2026-03-02T14:05Z", { timeZone: "Asia/Tokyo" })).toEqual({ grain: "minute", wall: Date.UTC(2026, 2, 2, 23, 5) });
    expect(parseTime("2026-03", {})).toEqual({ grain: "month", wall: Date.UTC(2026, 2, 1) });
    expect(parseTime("soon", {})).toBeNull();
    expect(parseTime(null, {})).toBeNull();
    expect(parseTime(NaN, {})).toBeNull();
    expect(parseTime(1e20, {})).toBeNull();
  });
});
