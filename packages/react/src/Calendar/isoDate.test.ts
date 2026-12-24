import { describe, expect, it } from "vitest";
import { addDays, addMonths, clampDate, daysInMonth, isIsoDate, toIso, weekdayOf } from "./isoDate.js";

describe("isoDate (D203)", () => {
  it.each(["2026-12-31", "2024-02-29", "0001-01-01", "9999-12-31"])("takes %s", (d) => expect(isIsoDate(d)).toBe(true));
  it.each(["2026-02-29", "2026-13-01", "2026-00-10", "2026-1-1", "26-01-01", "2026-12-31T00:00", "", "0000-01-01"])(
    "refuses %j",
    (d) => expect(isIsoDate(d)).toBe(false),
  );

  it("adds days over months, years and a leap day", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2024-02-28", 1)).toBe("2024-02-29");
    expect(addDays("2024-03-01", -1)).toBe("2024-02-29");
    // The day the clocks change in Europe.
    expect(addDays("2026-03-28", 7)).toBe("2026-04-04");
  });

  it("adds months and keeps the day, or the month's last", () => {
    expect(addMonths("2026-01-31", 1)).toBe("2026-02-28");
    expect(addMonths("2026-01-31", -2)).toBe("2025-11-30");
    expect(addMonths("2024-02-29", 12)).toBe("2025-02-28");
  });

  it("stops at the first and the last day there is", () => {
    expect(addDays("9999-12-31", 1)).toBe("9999-12-31");
    expect(addDays("0001-01-01", -1)).toBe("0001-01-01");
    expect(addMonths("9999-12-15", 1)).toBe("9999-12-31");
    expect(addMonths("0001-01-15", -1)).toBe("0001-01-01");
  });

  it("knows weekdays, also before the year 100", () => {
    expect(weekdayOf("2026-12-24")).toBe(4);
    expect(weekdayOf("2026-12-27")).toBe(0);
    expect(weekdayOf("0001-01-01")).toBe(1);
  });

  it("counts a month's days and writes a date", () => {
    expect(daysInMonth("2024-02-10")).toBe(29);
    expect(daysInMonth("2026-02-10")).toBe(28);
    expect(toIso(33, 1, 2)).toBe("0033-01-02");
    expect(toIso(2026, 2, 30)).toBeNull();
  });

  it("keeps a date between two limits, either of which may be missing", () => {
    expect(clampDate("2026-05-05", "2026-06-01", null)).toBe("2026-06-01");
    expect(clampDate("2026-05-05", null, "2026-01-01")).toBe("2026-01-01");
    expect(clampDate("2026-05-05", null, null)).toBe("2026-05-05");
  });
});
