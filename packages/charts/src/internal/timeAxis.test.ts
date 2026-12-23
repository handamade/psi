import { describe, expect, it, vi } from "vitest";
import type { Column, TypedTable } from "../types";
import * as format from "./format";
import { axisLabels, rowLabels } from "./timeAxis";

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
