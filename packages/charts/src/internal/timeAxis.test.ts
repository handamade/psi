import { describe, expect, it, vi } from "vitest";
import type { Column, TimeSpan, TypedTable, WeeklyHours } from "../types";
import * as format from "./format";
import { textWidth } from "./textWidth";
import { axisLabels, rowLabels, timeLabels } from "./timeAxis";
import { readTimes, timeScale } from "./timeScale";

const L = "en-GB";
const at = (day: number, hour: number, minute = 0, second = 0) => new Date(Date.UTC(2026, 2, day, hour, minute, second)).toISOString();
const table = (cells: (string | number | null)[], column: Partial<Column> = {}): [TypedTable, Column] => {
  const col: Column = { key: "t", kind: "time", ...column };
  return [{ columns: [col], rows: cells.map((t) => ({ t })) }, col];
};
/** The labels under a chart `length` px wide, as "row text". */
function labels(cells: (string | number | null)[], length: number, column: Partial<Column> = {}, formats: Parameters<typeof axisLabels>[3] = L) {
  const [data, col] = table(cells, column);
  const step = length / cells.length;
  return axisLabels(data, "t", col, formats, { at: (i) => step * (i + 0.5), length, right: 16 }).map((l) => l.text);
}
const every = (count: number, minutes: number, from = [2, 9, 0] as [number, number, number]) => Array.from({ length: count }, (_, i) => at(from[0], from[1], from[2] + i * minutes));

describe("times within one day (D187)", () => {
  it("stand on round times, the smallest step that fits", () => {
    expect(labels(every(60, 1), 600, { grain: "minute" })).toEqual(["09:00", "09:05", "09:10", "09:15", "09:20", "09:25", "09:30", "09:35", "09:40", "09:45", "09:50", "09:55"]);
    expect(labels(every(60, 1), 260, { grain: "minute" })).toEqual(["09:00", "09:15", "09:30", "09:45"]);
    expect(labels(every(24, 60, [2, 0, 0]), 600, { grain: "hour" })).toEqual(["00:00", "02:00", "04:00", "06:00", "08:00", "10:00", "12:00", "14:00", "16:00", "18:00", "20:00", "22:00"]);
  });
  it("leave out a first row that is not on one", () => {
    expect(labels(every(60, 1, [2, 9, 3]), 260, { grain: "minute" })).toEqual(["09:15", "09:30", "09:45", "10:00"]);
  });
  it("have seconds only when a label needs them", () => {
    const seconds = Array.from({ length: 30 }, (_, i) => at(2, 9, 0, i));
    expect(labels(seconds, 600)).toEqual(["09:00:00", "09:00:05", "09:00:10", "09:00:15", "09:00:20", "09:00:25"]);
    expect(labels(every(4, 1), 600, { grain: "second" })).toEqual(["09:00", "09:01", "09:02", "09:03"]);
  });
  it("are in the column's time zone, then the provider's", () => {
    expect(labels([at(2, 9)], 300, { grain: "hour", timeZone: "Asia/Tokyo" })).toEqual(["18:00"]);
    expect(labels([at(2, 9)], 300, { grain: "hour" }, { locale: L, timeZone: "Asia/Kolkata" })).toEqual(["14:30"]);
  });
  it("follow a twelve-hour clock, with room for it", () => {
    const text = labels(every(24, 60, [2, 0, 0]), 600, { grain: "hour" }, "en-US").map((t) => t.replace(/\s/g, " "));
    expect(text).toContain("12:00 PM");
    expect(text[0]).toBe("12:00 AM");
  });
  it("one row always has a label, round or not", () => {
    expect(labels([at(2, 9, 7)], 300, { grain: "minute" })).toEqual(["09:07"]);
    expect(labels([at(2, 9, 7, 13)], 20)).toHaveLength(1);
  });
  it("skip a cell that is missing or cannot be read", () => {
    expect(labels([null, at(2, 9), "soon", at(2, 10)], 400, { grain: "hour" })).toEqual(["09:00", "10:00"]);
    expect(labels([null, null], 400, { grain: "hour" })).toEqual(["—", "—"]);
  });
});

describe("several days", () => {
  it("say the date where the day changes, and first", () => {
    expect(labels(every(48, 60, [2, 0, 0]), 600, { grain: "hour" })).toEqual(["2 Mar", "06:00", "12:00", "18:00", "3 Mar", "06:00", "12:00", "18:00"]);
  });
  it("start a day at its first row, wherever trading opens", () => {
    const open = [2, 3, 4].flatMap((day) => every(9, 60, [day, 8, 0]));
    const text = labels(open, 700, { grain: "hour" });
    expect(text.filter((t) => t.includes("Mar"))).toEqual(["2 Mar", "3 Mar", "4 Mar"]);
    expect(text).toContain("12:00");
    expect(text).not.toContain("08:00");
  });
  it("drop the times, then whole days, as they run out of room", () => {
    const week = every(24 * 7, 60, [2, 0, 0]);
    expect(labels(week, 420, { grain: "hour" })).toEqual(["2 Mar", "3 Mar", "4 Mar", "5 Mar", "6 Mar", "7 Mar", "8 Mar"]);
    expect(labels(week, 260, { grain: "hour" })).toEqual(["2 Mar", "4 Mar", "6 Mar", "8 Mar"]);
  });
  it("start with the day most rows are in, when the first has only its last minutes", () => {
    expect(labels(every(24, 60, [2, 23, 0]), 584, { grain: "hour" })).toEqual(["3 Mar", "04:00", "06:00", "08:00", "10:00", "12:00", "14:00", "16:00", "18:00", "20:00", "22:00"]);
    for (let minute = 1; minute < 60; minute++) {
      for (const width of [304, 584]) {
        const text = labels(every(60, 1, [2, 23, minute]), width, { grain: "minute" });
        expect(text.length, `23:${minute} at ${width}px`).toBeGreaterThan(1);
        if (minute > 32) expect(text, `23:${minute} at ${width}px`).toContain("3 Mar");
      }
    }
  });
  it("keep their times when the first or last day is short", () => {
    const text = labels(every(96, 60, [2, 22, 0]), 584, { grain: "hour" });
    expect(text.filter((t) => t.includes("Mar"))).toEqual(["3 Mar", "4 Mar", "5 Mar", "6 Mar"]);
    expect(text).toContain("12:00");
    const july = Array.from({ length: 48 }, (_, i) => new Date(Date.UTC(2026, 6, 5, i)).toISOString());
    expect(labels(july, 584, { grain: "hour", timeZone: "America/New_York" }).filter((t) => t.includes("Jul"))).toEqual(["4 Jul", "5 Jul", "6 Jul"]);
    expect(labels(july, 304, { grain: "hour", timeZone: "America/New_York" }).filter((t) => t.includes("Jul"))).toEqual(["5 Jul", "6 Jul"]);
  });
  it("write only the labels they draw, however many rows there are", () => {
    const written = vi.spyOn(format, "dateText");
    expect(labels(every(1000, 1), 600, { grain: "minute" }, "en-IE")).toContain("12:00");
    expect(written).toHaveBeenCalled();
    expect(written.mock.calls.length).toBeLessThan(40);
    written.mockRestore();
  });
  it("never crowd: every pair keeps 16px between their texts", () => {
    for (const count of [30, 97, 200, 1000]) {
      for (const width of [200, 333, 640, 1200]) {
        const [data, col] = table(every(count, 15, [2, 7, 45]), { grain: "minute" });
        const step = width / count;
        const place = (i: number) => step * (i + 0.5);
        const marks = axisLabels(data, "t", col, L, { at: place, length: width, right: 16 });
        expect(marks.length).toBeGreaterThan(0);
        for (let k = 1; k < marks.length; k++) expect(place(marks[k]!.i) - place(marks[k - 1]!.i)).toBeGreaterThanOrEqual(48);
      }
    }
  });
});

describe("days and longer are as they were", () => {
  it("labels every nth row", () => {
    const [data, col] = table(["2026-01", "2026-02", "2026-03", "2026-04"], { grain: "month" });
    const all = (length: number) => axisLabels(data, "t", col, L, { at: (i) => i, length, right: 0 }).map((l) => l.text);
    expect(all(400)).toEqual(["Jan", "Feb", "Mar", "Apr"]);
    expect(all(100)).toEqual(["Jan", "Mar"]);
  });
});

it("rowLabels names every row, and each day once", () => {
  const [data, col] = table([at(2, 14), at(2, 15), at(3, 9), "soon"], { grain: "hour" });
  expect(rowLabels(data, "t", col, L).map((l) => l.text)).toEqual(["2 Mar, 14:00", "15:00", "3 Mar, 09:00", "–"]);
  const [months, month] = table(["2026-01", "2026-02"]);
  expect(rowLabels(months, "t", month, L).map((l) => l.text)).toEqual(["Jan", "Feb"]);
});

describe("labels on a time axis (D214)", () => {
  /** The labels of rows at their own time, `length` px wide, with their places. */
  function onAxis(cells: (string | number)[], length: number, options: { closed?: TimeSpan[]; column?: Partial<Column>; formats?: Parameters<typeof axisLabels>[3] } = {}) {
    const [data, col] = table(cells, { grain: "hour", ...options.column });
    const { times, warnings } = readTimes(data, "t", col, options.formats ?? L, options.closed);
    expect(warnings).toEqual([]);
    const scale = timeScale(times!, length);
    return { labels: timeLabels(times!, scale, options.formats ?? L, { length, right: 16 }), scale };
  }
  const text = (...args: Parameters<typeof onAxis>) => onAxis(...args).labels.map((l) => l.text);
  const trading = [2, 3, 4].flatMap((day) => every(10, 60, [day, 8, 0]));
  const nights = [2, 3].map((day) => ({ from: at(day, 18), to: at(day + 1, 8) }));

  it("are the ones of evenly spaced rows when no time is missing", () => {
    for (const cells of [every(48, 60, [2, 0, 0]), every(24, 60, [2, 0, 0])]) expect(text(cells, 600)).toEqual(labels(cells, 600, { grain: "hour" }));
    expect(text(every(60, 1), 600, { column: { grain: "minute" } })).toEqual(labels(every(60, 1), 600, { grain: "minute" }));
  });
  it("stand on round times in a night without rows, with the date at midnight", () => {
    expect(text(trading, 900)).toEqual(["2 Mar", "12:00", "18:00", "3 Mar", "06:00", "12:00", "18:00", "4 Mar", "06:00", "12:00"]);
  });
  it("say the date where the day opens when its midnight is cut out, and nothing in the cut", () => {
    const { labels, scale } = onAxis(trading, 900, { closed: nights });
    const dates = labels.filter((l) => l.text.includes("Mar"));
    expect(dates.map((l) => l.text)).toEqual(["2 Mar", "3 Mar", "4 Mar"]);
    expect(dates.map((l) => l.x)).toEqual([0, 10, 20].map((i) => expect.closeTo(scale.at(i))));
    for (const { from, to } of scale.cuts) expect(labels.filter((l) => l.x > scale.x(from) + 0.1 && l.x < scale.x(to) - 0.1)).toEqual([]);
  });
  it("open a day at a time that is not round", () => {
    const cells = [2, 3].flatMap((day) => every(13, 30, [day, 9, 30]));
    const labels = text(cells, 700, { column: { grain: "minute" }, closed: [{ from: at(2, 16), to: at(3, 9, 30) }] });
    expect(labels.filter((t) => t.includes("Mar"))).toEqual(["2 Mar", "3 Mar"]);
    expect(labels).toContain("12:00");
  });
  it("are round on the reader's clock, also half an hour off and over a clock change", () => {
    expect(text(every(12, 60, [2, 3, 0]), 600, { column: { timeZone: "Asia/Kolkata" } }).every((t) => /^\d\d:00$/.test(t))).toBe(true);
    const autumn = Array.from({ length: 48 }, (_, i) => Date.UTC(2026, 9, 24, 11 + i));
    const { labels, scale } = onAxis(autumn, 900, { column: { timeZone: "Europe/London" } });
    // Midnight in summer time is 23:00 UTC, the twelfth row after 11:00; the next one is 25 hours later.
    expect(labels.filter((l) => l.text.includes("Oct")).map((l) => [l.text, l.x])).toEqual([["24 Oct", expect.closeTo(scale.at(0))], ["25 Oct", expect.closeTo(scale.at(12))], ["26 Oct", expect.closeTo(scale.at(37))]]);
  });
  it("say the date at one o'clock on a day whose midnight a clock change skips", () => {
    for (const [timeZone, midnight, date] of [["Africa/Cairo", Date.UTC(2026, 3, 23, 22), "24 Apr"], ["America/Santiago", Date.UTC(2026, 8, 6, 4), "6 Sept"]] as const) {
      const cells = Array.from({ length: 48 }, (_, i) => midnight + (i - 24) * 3_600_000);
      const { labels, scale } = onAxis(cells, 900, { column: { timeZone } });
      expect(labels.find((l) => l.text === date)?.x, timeZone).toBeCloseTo(scale.at(24));
    }
  });
  it("go through the hour that autumn repeats, with each reading at both its places", () => {
    // 00:00 to 02:10 on the clock in London, with 01:00 to 02:00 twice.
    const from = Date.UTC(2026, 9, 24, 23);
    const { labels, scale } = onAxis(Array.from({ length: 191 }, (_, i) => from + i * 60_000), 640, { column: { grain: "minute", timeZone: "Europe/London" } });
    expect(labels.map((l) => l.text)).toEqual(["00:00", "00:15", "00:30", "00:45", "01:00", "01:15", "01:30", "01:45", "01:00", "01:15", "01:30", "01:45", "02:00"]);
    labels.forEach((l, k) => expect(l.x).toBeCloseTo(scale.at(k * 15)));
    // An axis that starts and ends inside it.
    const inside = Array.from({ length: 51 }, (_, i) => Date.UTC(2026, 9, 25, 0, 30 + i));
    expect(text(inside, 640, { column: { grain: "minute", timeZone: "Europe/London" } })).toEqual(["01:30", "01:35", "01:40", "01:45", "01:50", "01:55", "01:00", "01:05", "01:10", "01:15", "01:20"]);
  });
  it("end, also over a clock change that is on no round time", () => {
    const cells = Array.from({ length: 24 }, (_, i) => Date.UTC(1972, 0, 6, 12 + i));
    expect(text(cells, 640, { column: { timeZone: "Africa/Monrovia" } })).toContain("7 Jan");
  });
  it("keep their step beside a short cut", () => {
    // Hong Kong: 09:30 to 16:00 with lunch from 12:00 to 13:00, every five minutes.
    const cells = [...every(31, 5, [2, 9, 30]), ...every(37, 5, [2, 13, 0])];
    const { labels, scale } = onAxis(cells, 640, { column: { grain: "minute" }, closed: [{ from: at(2, 12), to: at(2, 13) }] });
    expect(scale.cuts).toHaveLength(1);
    expect(labels.map((l) => l.text)).toEqual(["09:30", "10:00", "10:30", "11:00", "11:30", "13:00", "13:30", "14:00", "14:30", "15:00", "15:30", "16:00"]);
  });
  it("never crowd, and do not take long, however much time there is", () => {
    for (const span of [60, 3600, 86_400, 86_400 * 30, 86_400 * 365 * 56]) {
      for (const width of [200, 333, 640, 1200]) {
        const { labels } = onAxis([0, 1, 2].map((i) => Date.UTC(2026, 2, 2, 7, 45) + (i * span * 1000) / 2), width, { column: { grain: "second" } });
        expect(labels.length, `${span}s at ${width}px`).toBeGreaterThan(0);
        for (let k = 1; k < labels.length; k++) expect(labels[k]!.x - labels[k - 1]!.x).toBeGreaterThanOrEqual(48);
      }
    }
  });
});

describe("labels on an axis of days (D224)", () => {
  const weekend: WeeklyHours = { days: [6, 0] };
  /** `count` weekdays from a date. */
  const weekdays = (from: string, count: number) => {
    const out: string[] = [];
    for (let t = Date.parse(from); out.length < count; t += 86_400_000) if (![0, 6].includes(new Date(t).getUTCDay())) out.push(new Date(t).toISOString().slice(0, 10));
    return out;
  };
  const labelled = (cells: string[], length: number, closed: (TimeSpan | WeeklyHours)[] = [weekend], formats: Parameters<typeof axisLabels>[3] = L) => {
    const [data, col] = table(cells, { grain: "day" });
    const { times } = readTimes(data, "t", col, formats, closed);
    return timeLabels(times!, timeScale(times!, length), formats, { length, right: 16 });
  };
  const text = (...of: Parameters<typeof labelled>) => labelled(...of).map((l) => l.text);

  it("name every day when there is room, then each Monday, every other one, and the months", () => {
    const month = weekdays("2026-03-02", 20);
    expect(text(month.slice(0, 5), 600)).toEqual(["2 Mar", "3 Mar", "4 Mar", "5 Mar", "6 Mar"]);
    expect(text(month, 600)).toEqual(["2 Mar", "9 Mar", "16 Mar", "23 Mar"]);
    expect(text(month, 160)).toEqual(["9 Mar", "23 Mar"]);
    expect(text(weekdays("2026-02-02", 100), 480)).toEqual(["Feb", "Mar", "Apr", "May", "Jun"]);
  });
  it("say the year in January, and years alone when the chart is long", () => {
    expect(text(weekdays("2025-11-03", 90), 480)).toEqual(["Nov", "Dec", "2026", "Feb", "Mar"]);
    expect(text(weekdays("2020-01-01", 1500), 480)).toEqual(["2020", "2021", "2022", "2023", "2024", "2025"]);
  });
  it("stand at the first open day: a month that begins on a weekend at its Monday, a week with a holiday on its Tuesday", () => {
    const cells = weekdays("2026-07-01", 100);
    const [data, col] = table(cells, { grain: "day" });
    const { times } = readTimes(data, "t", col, L, [weekend]);
    const scale = timeScale(times!, 480);
    // 1 August 2026 is a Saturday.
    expect(labelled(cells, 480).find((l) => l.text === "Aug")!.x).toBeCloseTo(scale.at(cells.indexOf("2026-08-03")));
    const easter = weekdays("2026-03-30", 15).filter((d) => d !== "2026-04-06");
    expect(text(easter, 480, [weekend, { from: "2026-04-06", to: "2026-04-07" }])).toEqual(["30 Mar", "7 Apr", "13 Apr"]);
  });
  it("leave out a stretch that began before the first row", () => {
    expect(text(weekdays("2026-03-04", 15), 480)).toEqual(["9 Mar", "16 Mar", "23 Mar"]);
  });
  it("say the first day when there is no room for two", () => {
    expect(text(weekdays("2026-03-02", 5), 60)).toEqual(["2 Mar"]);
    expect(text(["2026-03-02"], 300)).toEqual(["2 Mar"]);
  });
  it("are in the reader's language", () => {
    expect(text(weekdays("2026-02-02", 100), 480, [weekend], "de")).toEqual(["Feb", "Mär", "Apr", "Mai", "Jun"]);
  });
  it("never crowd and never leave the chart, however long it is", () => {
    for (const count of [2, 7, 23, 61, 130, 260, 800, 2600]) {
      for (const length of [120, 236, 420, 700, 1060]) {
        const shown = labelled(weekdays("2024-02-29", count), length);
        expect(shown.length).toBeGreaterThan(0);
        shown.forEach((l, k) => {
          expect(l.x).toBeGreaterThanOrEqual(0);
          expect(l.x + textWidth(l.text) / 2).toBeLessThanOrEqual(length + 16);
          if (k > 0) expect(l.x - shown[k - 1]!.x).toBeGreaterThanOrEqual(48 - 1e-6);
        });
      }
    }
  });
});
