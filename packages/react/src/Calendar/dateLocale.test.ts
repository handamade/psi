import { afterEach, describe, expect, it, vi } from "vitest";
import { clockIn, dayNumber, fullDate, monthTitle, todayIn, weekdayNames, weekStart } from "./dateLocale.js";

const LOCALES = [
  "en-GB", "en-US", "en-CA", "en-AU", "en-IN", "en-ZA", "de", "de-CH", "fr", "fr-CA", "es", "es-MX", "pt-BR", "pt-PT", "it", "nl", "sv", "pl",
  "ru", "tr", "ja", "ko", "zh", "zh-TW", "th", "vi", "id", "hi", "he", "ar", "ar-EG", "ar-SA", "ar-AE", "ar-MA", "fa", "dv", "el", "bg", "uk", "ur-PK", "bn",
];

describe("weekStart (D203)", () => {
  afterEach(() => vi.restoreAllMocks());

  it("is Intl's answer, with Sunday as 0", () => {
    expect(weekStart("en-GB")).toBe(1);
    expect(weekStart("en-US")).toBe(0);
    expect(weekStart("ar-EG")).toBe(6);
  });

  it("comes to the same without Intl's week info, as in Firefox", () => {
    type Weeks = { getWeekInfo?: () => { firstDay: number }; weekInfo?: { firstDay: number } };
    const proto = Intl.Locale.prototype as unknown as Weeks;
    const own = Object.getOwnPropertyDescriptor(proto, "getWeekInfo")!;
    const known = LOCALES.map((tag) => own.value.call(new Intl.Locale(tag)).firstDay % 7);
    Object.defineProperty(proto, "getWeekInfo", { configurable: true, value: undefined });
    try {
      expect(Object.fromEntries(LOCALES.map((tag) => [tag, weekStart(tag)]))).toEqual(
        Object.fromEntries(LOCALES.map((tag, i) => [tag, known[i]])),
      );
    } finally {
      Object.defineProperty(proto, "getWeekInfo", own);
    }
  });
});

describe("names (D203)", () => {
  it("starts the weekday names at the first day, short when they fit", () => {
    expect(weekdayNames("en-GB", 1).map((d) => d.short)).toEqual(["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]);
    expect(weekdayNames("fr", 1)[0]).toEqual({ short: "lun", long: "lundi" });
    expect(weekdayNames("en-US", 0)[0]).toEqual({ short: "Sun", long: "Sunday" });
  });

  it("falls back to the narrow name where the short one is a whole word", () => {
    expect(weekdayNames("ar-EG", 6).every((d) => [...d.short].length <= 4)).toBe(true);
  });

  it("writes the month, the full date and the day's number the locale's way", () => {
    expect(monthTitle("2026-12-24", "de")).toBe("Dezember 2026");
    // Whether a comma follows the weekday depends on the browser's version.
    expect(fullDate("2026-12-24", "en-GB")).toMatch(/^Thursday,? 24 December 2026$/);
    expect(dayNumber("2026-12-04", "ja")).toBe("4");
    expect(dayNumber("2026-12-24", "ar-EG")).toBe("٢٤");
  });

  it("stays in the Gregorian year where the locale counts otherwise", () => {
    expect(monthTitle("2026-12-24", "th")).toContain("2026");
    expect(monthTitle("2026-12-24", "fa")).toContain("۲۰۲۶");
  });
});

describe("todayIn (D203)", () => {
  it("is the day in the given zone", () => {
    const at = Date.UTC(2026, 11, 24, 23, 30);
    expect(todayIn("UTC", at)).toBe("2026-12-24");
    expect(todayIn("Asia/Tokyo", at)).toBe("2026-12-25");
    expect(todayIn("America/New_York", at)).toBe("2026-12-24");
  });
});

describe("clockIn (D210)", () => {
  it("is the time on the clock there, midnight as 00", () => {
    const at = Date.UTC(2026, 11, 24, 15, 0, 9);
    expect(clockIn("UTC", at)).toBe("2026-12-24T15:00:09");
    expect(clockIn("Asia/Tokyo", at)).toBe("2026-12-25T00:00:09");
  });
});
