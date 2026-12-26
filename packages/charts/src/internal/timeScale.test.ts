import { describe, expect, it } from "vitest";
import type { Column, TimeSpan, TypedTable, WeeklyHours } from "../types";
import { readTimes, timeScale } from "./timeScale";

const HOUR = 3_600_000;
const iso = (day: number, hour: number, minute = 0) => new Date(Date.UTC(2026, 2, day, hour, minute)).toISOString();
const day = (d: number, hours = 10) => Array.from({ length: hours }, (_, h) => iso(d, 8 + h));
const night = (d: number): TimeSpan => ({ from: iso(d, 18), to: iso(d + 1, 8) });

function read(cells: (string | number | null)[], options: { closed?: (TimeSpan | WeeklyHours)[]; column?: Partial<Column>; zone?: string } = {}) {
  const column: Column = { key: "t", kind: "time", ...options.column };
  const data: TypedTable = { columns: [column], rows: cells.map((t) => ({ t })) };
  return readTimes(data, "t", column, { locale: "en-GB", timeZone: options.zone }, options.closed);
}
const texts = (warnings: ReturnType<typeof read>["warnings"]) => warnings.map((w) => (typeof w === "string" ? w : w.text));
function draw(cells: (string | number | null)[], length: number, options?: Parameters<typeof read>[1]) {
  const { times, warnings } = read(cells, options);
  expect(warnings).toEqual([]);
  return timeScale(times!, length);
}

describe("rows at their own time (D214)", () => {
  it("stand as they do evenly spaced when no time is missing", () => {
    const scale = draw(day(2), 500);
    expect(scale.slot).toBeCloseTo(50);
    for (let i = 0; i < 10; i++) expect(scale.at(i)).toBeCloseTo(25 + 50 * i);
    expect([0, 9].map(scale.hit)).toEqual([[0, 50], [450, 500]].map((h) => h.map((n) => expect.closeTo(n))));
  });
  it("give a night its real width, and break the line there", () => {
    // 08:00 to 17:00, twice: 33 hours and half an hour at each end.
    const scale = draw([...day(2), ...day(3)], 340);
    expect(scale.slot).toBeCloseTo(10);
    expect(scale.at(10) - scale.at(9)).toBeCloseTo(150);
    expect(Array.from({ length: 20 }, (_, i) => scale.joined(i)).flatMap((j, i) => (j ? [] : [i]))).toEqual([0, 10]);
    expect(scale.marks).toEqual([]);
  });
  it("find the nearest row from inside a gap", () => {
    const scale = draw([...day(2), ...day(3)], 340);
    expect(scale.hit(9)[1]).toBeCloseTo(170);
    expect(scale.hit(10)[0]).toBeCloseTo(170);
  });
  it("break at one missing row, and not at a late one", () => {
    const late = draw([iso(2, 9), iso(2, 10), "2026-03-02T11:07Z", iso(2, 12), iso(2, 14)], 400);
    expect([1, 2, 3, 4].map(late.joined)).toEqual([true, true, true, false]);
  });
  it("have one step of room for one row, or for rows at one time", () => {
    expect(draw([iso(2, 9)], 300, { column: { grain: "hour" } }).at(0)).toBeCloseTo(150);
    expect(draw([iso(2, 9), iso(2, 9)], 300, { column: { grain: "hour" } }).at(1)).toBeCloseTo(150);
  });
  it("count hours, not clock readings, when the clocks change", () => {
    const zone = { column: { timeZone: "Europe/London" } };
    for (const [from, name] of [[Date.UTC(2026, 9, 24, 23), "autumn"], [Date.UTC(2026, 2, 28, 23), "spring"]] as const) {
      const scale = draw(Array.from({ length: 6 }, (_, i) => from + i * HOUR), 600, zone);
      for (let i = 1; i < 6; i++) expect(scale.at(i) - scale.at(i - 1), name).toBeCloseTo(100);
      expect([1, 2, 3, 4, 5].every(scale.joined), name).toBe(true);
    }
  });
  it("leave a row without a readable time out, with a place between its neighbours for the keys", () => {
    const scale = draw([iso(2, 9), "soon", null, iso(2, 12)], 400);
    expect([0, 1, 2, 3].map(scale.placed)).toEqual([true, false, false, true]);
    expect(scale.at(1)).toBeGreaterThan(scale.at(0));
    expect(scale.at(2)).toBeGreaterThan(scale.at(1));
    expect(scale.at(3)).toBeGreaterThan(scale.at(2));
    expect([1, 2, 3].map(scale.joined)).toEqual([false, false, false]);
  });
  it("give the pointer only rows that are drawn, also at the ends", () => {
    const scale = draw(["soon", iso(2, 8), iso(2, 9), null, iso(2, 10), "later"], 300);
    expect([1, 2, 4].map(scale.hit)).toEqual([[0, 100], [100, 200], [200, 300]].map((h) => h.map((n) => expect.closeTo(n))));
    for (const i of [0, 3, 5]) expect(scale.hit(i)[1] - scale.hit(i)[0], `row ${i}`).toBe(0);
  });
});

describe("what cannot be placed is evenly spaced, and says why", () => {
  it("a column that is no time within a day", () => {
    const month = read(["2026-01", "2026-02"]);
    expect(month.times).toBeNull();
    expect(texts(month.warnings)).toEqual([expect.stringContaining('spacing="time" needs days, or times within a day, and column "t" has neither')]);
    expect(read(["a"], { column: { kind: "label" } }).warnings).toHaveLength(1);
  });
  it("rows out of order", () => {
    const { times, warnings } = read([iso(2, 9), iso(2, 11), iso(2, 10)]);
    expect(times).toBeNull();
    expect(texts(warnings)).toEqual([expect.stringContaining("row 2 is earlier than the row before it")]);
  });
  it("but no rows, or none that can be read, is no fault of the option's", () => {
    expect(read([])).toEqual({ times: null, warnings: [] });
    expect(read(["soon"])).toEqual({ times: null, warnings: [] });
  });
});

describe("closed hours (D214)", () => {
  const cells = [...day(2), ...day(3), ...day(4)];
  it("are cut to one step and 16px, and marked in the middle", () => {
    const scale = draw(cells, 640, { closed: [night(2), night(3)] });
    // 17:00 to 18:00, the cut, and 08:00.
    expect(scale.at(10) - scale.at(9)).toBeCloseTo(2 * scale.slot + 16);
    expect(scale.at(29)).toBeCloseTo(640 - scale.slot / 2);
    expect(scale.marks).toHaveLength(2);
    expect(scale.marks[0]).toBeCloseTo(scale.at(9) + scale.slot + (scale.slot + 16) / 2);
    expect(scale.joined(10)).toBe(false);
  });
  it("leave a night that nobody named at its real width", () => {
    const scale = draw(cells, 640, { closed: [night(2)] });
    expect(scale.at(20) - scale.at(19)).toBeCloseTo(15 * scale.slot);
    expect(scale.marks).toHaveLength(1);
  });
  it("take a row at either end as outside", () => {
    const scale = draw([iso(2, 16), iso(2, 17), iso(3, 8), iso(3, 9)], 400, { closed: [{ from: iso(2, 17), to: iso(3, 8) }] });
    expect(scale.at(2) - scale.at(1)).toBeCloseTo(scale.slot + 16);
  });
  it("are not cut with a row inside, and the warning names both", () => {
    const { times, warnings } = read(cells, { closed: [{ from: iso(2, 16), to: iso(3, 8) }] });
    expect(times!.closed).toEqual([]);
    expect(texts(warnings)).toEqual([expect.stringContaining(`row 9 is inside the closed span from "${iso(2, 16)}" to "${iso(3, 8)}"`)]);
  });
  it("say when a span cannot be read or runs backwards", () => {
    expect(texts(read(cells, { closed: [{ from: "tonight", to: iso(3, 8) }] }).warnings)).toEqual([expect.stringContaining("tonight")]);
    expect(texts(read(cells, { closed: [{ from: iso(3, 8), to: iso(2, 18) }] }).warnings)).toEqual([expect.stringContaining("ends before it starts")]);
  });
  it("say it of every span that is wrong", () => {
    const { warnings } = read(cells, { closed: [{ from: "tonight", to: iso(3, 8) }, { from: iso(4, 8), to: iso(3, 18) }] });
    expect(texts(warnings)).toEqual([expect.stringContaining("tonight"), expect.stringContaining("ends before it starts")]);
    expect(new Set(warnings.map((w) => (typeof w === "string" ? w : w.once))).size).toBe(2);
  });
  it("join when they touch or overlap, and are ignored past the ends", () => {
    const spans = [{ from: iso(2, 22), to: iso(3, 8) }, { from: iso(2, 18), to: iso(2, 23) }, night(4), { from: iso(1, 0), to: iso(2, 8) }];
    expect(read(cells, { closed: spans }).times!.closed).toEqual([{ from: Date.UTC(2026, 2, 2, 18), to: Date.UTC(2026, 2, 3, 8) }]);
  });
  it("that are short keep their width and still break the line", () => {
    const scale = draw([9, 10, 11, 12, 13].map((h) => iso(2, h)), 200, { closed: [{ from: iso(2, 11), to: iso(2, 12) }] });
    expect(scale.at(3) - scale.at(2)).toBeCloseTo(40);
    expect(scale.marks).toEqual([]);
    expect([1, 2, 3, 4].map(scale.joined)).toEqual([true, true, false, true]);
  });
  it("never squeeze the days out, however many there are", () => {
    const many = Array.from({ length: 200 }, (_, d) => Date.UTC(2026, 0, 1 + d, 8));
    const cells = many.flatMap((open) => Array.from({ length: 10 }, (_, h) => open + h * HOUR));
    const closed = many.slice(1).map((open) => ({ from: open - 14 * HOUR, to: open }));
    const scale = draw(cells, 600, { closed });
    expect(scale.at(9) - scale.at(0)).toBeGreaterThan(1);
    expect(scale.at(cells.length - 1)).toBeLessThanOrEqual(600);
    for (let k = 1; k < scale.marks.length; k++) expect(scale.marks[k]! - scale.marks[k - 1]!).toBeGreaterThanOrEqual(8);
  });
  it("without an offset are read on the column's clock, when its rows are instants", () => {
    const { times } = read(cells, { closed: [{ from: "2026-03-03T03:00", to: "2026-03-03T17:00" }], column: { timeZone: "Asia/Tokyo" } });
    expect(times!.closed).toEqual([{ from: Date.UTC(2026, 2, 2, 18), to: Date.UTC(2026, 2, 3, 8) }]);
    const clock = read(["2026-03-02T17:00", "2026-03-03T08:00"], { closed: [{ from: "2026-03-02T18:00", to: "2026-03-03T08:00" }], column: { timeZone: "Asia/Tokyo" } });
    expect(clock.times!.closed).toEqual([{ from: Date.UTC(2026, 2, 2, 18), to: Date.UTC(2026, 2, 3, 8) }]);
  });
});

it("a clock's reading and its instant lead to each other, over a clock change", () => {
  const { times } = read([Date.UTC(2026, 2, 28, 12), Date.UTC(2026, 2, 29, 12)], { zone: "Europe/London" });
  const { toWall, toInstant } = times!;
  expect(toInstant(Date.UTC(2026, 2, 29, 0))).toBe(Date.UTC(2026, 2, 29, 0));
  expect(toInstant(Date.UTC(2026, 2, 29, 12))).toBe(Date.UTC(2026, 2, 29, 11));
  // 01:30 did not happen.
  expect(toInstant(Date.UTC(2026, 2, 29, 1, 30))).toBeNull();
  expect(toWall(Date.UTC(2026, 2, 29, 11))).toBe(Date.UTC(2026, 2, 29, 12));
});

describe("days (D224)", () => {
  const DAY = 24 * HOUR;
  const date = (t: number) => new Date(t).toISOString().slice(0, 10);
  /** Weekdays from Monday 2 March 2026, `weeks` of them. */
  const weekdays = (weeks: number, without: string[] = []) =>
    Array.from({ length: weeks * 7 }, (_, d) => Date.UTC(2026, 2, 2 + d)).filter((t) => ![0, 6].includes(new Date(t).getUTCDay())).map(date).filter((d) => !without.includes(d));
  const weekend: WeeklyHours = { days: [6, 0] };
  const pitches = (scale: ReturnType<typeof draw>, n: number) => Array.from({ length: n - 1 }, (_, i) => scale.at(i + 1) - scale.at(i));

  it("stand at their date, so a weekend without rows is a gap", () => {
    const scale = draw(weekdays(2), 120);
    expect(scale.slot).toBeCloseTo(10);
    expect(scale.at(5) - scale.at(4)).toBeCloseTo(30);
    expect([4, 5].map(scale.joined)).toEqual([true, false]);
  });
  it("leave out a weekend whole: Friday stands beside Monday, the line runs on and nothing is marked", () => {
    const scale = draw(weekdays(3), 150, { closed: [weekend] });
    for (const pitch of pitches(scale, 15)) expect(pitch).toBeCloseTo(10);
    expect(scale.slot).toBeCloseTo(10);
    expect(Array.from({ length: 14 }, (_, i) => scale.joined(i + 1))).toEqual(Array(14).fill(true));
    expect(scale.marks).toEqual([]);
  });
  it("keep a weekday without a row as a gap, and leave out a holiday the app lists", () => {
    const cells = weekdays(3, ["2026-03-11"]);
    const gap = draw(cells, 150, { closed: [weekend] });
    expect(gap.at(7) - gap.at(6)).toBeCloseTo(20);
    expect(gap.joined(7)).toBe(false);
    const holiday = draw(cells, 140, { closed: [weekend, { from: "2026-03-11", to: "2026-03-12" }] });
    expect(holiday.at(7) - holiday.at(6)).toBeCloseTo(10);
    expect(holiday.joined(7)).toBe(true);
  });
  it("count whole days only: hours add up to them, a night does not", () => {
    const fx: WeeklyHours[] = [{ days: [5], from: "17:00" }, { days: [6] }, { days: [0], to: "17:00" }];
    const scale = draw(weekdays(2), 110, { closed: fx });
    expect(scale.at(5) - scale.at(4)).toBeCloseTo(20);
    expect(read(weekdays(1), { closed: [{ from: "17:00", to: "08:00" }] }).times!.closed).toEqual([]);
  });
  it("a special Saturday with a row is drawn, and Sunday is still left out", () => {
    const scale = draw([...weekdays(1), "2026-03-07", "2026-03-09"], 70, { closed: [weekend] });
    for (const pitch of pitches(scale, 7)) expect(pitch).toBeCloseTo(10);
  });
  it("are all as wide, over the nights the clock changes too", () => {
    const cells = Array.from({ length: 10 }, (_, d) => Date.UTC(2026, 2, 25 + d, 12));
    const scale = draw(cells, 100, { column: { grain: "day", timeZone: "Europe/London" } });
    for (const pitch of pitches(scale, 10)) expect(pitch).toBeCloseTo(10);
  });
  it("say what is wrong with the closed days", () => {
    const say = (closed: (TimeSpan | WeeklyHours)[]) => texts(read(weekdays(2), { closed }).warnings);
    expect(say([{ days: [1, 2] }])).toEqual([expect.stringContaining("a row on every one of their days")]);
    expect(say([{ from: "2026-03-10", to: "2026-03-11" }])).toEqual([expect.stringContaining("row 6 is inside")]);
    expect(say([{ days: [7] }])).toEqual([expect.stringContaining("cannot be read")]);
    expect(say([weekend, { from: "2026-12-25", to: "2026-12-26" }])).toEqual([]);
  });
});

describe("hours closed every week (D224)", () => {
  const zoned = { timeZone: "Europe/London" };
  /** 08:00 to 16:00 on London's clock on each date, `ahead` hours from UTC. */
  const session = (month: number, d: number, ahead: number) => Array.from({ length: 9 }, (_, h) => Date.UTC(2026, month, d, 8 + h - ahead));
  const night: WeeklyHours = { from: "17:00", to: "08:00" };
  const at = (spans: { from: number; to: number }[]) => spans.map((s) => [s.from, s.to].map((t) => new Date(t).toISOString().slice(5, 16)));

  it("follow the clock over the change to summer time", () => {
    // Friday 27 and Monday 30 March: the clocks go forward on the 29th.
    const { times, warnings } = read([...session(2, 26, 0), ...session(2, 27, 0), ...session(2, 30, 1), ...session(2, 31, 1)], { column: zoned, closed: [night, { days: [6, 0] }] });
    expect(warnings).toEqual([]);
    expect(at(times!.closed)).toEqual([["03-26T17:00", "03-27T08:00"], ["03-27T17:00", "03-30T07:00"], ["03-30T16:00", "03-31T07:00"]]);
  });
  it("and over the change back", () => {
    const { times } = read([...session(9, 23, 1), ...session(9, 26, 0)], { column: zoned, closed: [night, { days: [6, 0] }] });
    expect(at(times!.closed)).toEqual([["10-23T16:00", "10-26T08:00"]]);
  });
  it("a time that comes twice is the first of the two, and one that is skipped is the moment of the change", () => {
    const hours = (month: number, d: number) => Array.from({ length: 30 }, (_, h) => Date.UTC(2026, month, d, h - 6)).filter((_, h) => h < 5 || h > 8);
    const spring = read(hours(2, 29), { column: zoned, closed: [{ days: [6], from: "23:30", to: "01:30" }] });
    expect(at(spring.times!.closed)).toEqual([["03-28T23:30", "03-29T01:00"]]);
    // New York and London read the same rule, west and east of Greenwich.
    const autumn = (timeZone: string, month: number, d: number) =>
      at(read([Date.UTC(2026, month, d, -6), Date.UTC(2026, month, d, 20)], { column: { grain: "hour", timeZone }, closed: [{ days: [0], from: "01:30", to: "03:00" }] }).times!.closed);
    expect(autumn("Europe/London", 9, 25)).toEqual([["10-25T00:30", "10-25T03:00"]]);
    expect(autumn("America/New_York", 10, 1)).toEqual([["11-01T05:30", "11-01T08:00"]]);
  });
  it("cut a foreign-exchange weekend in one, from Friday to Sunday 17:00 in New York", () => {
    const cells = [...Array.from({ length: 6 }, (_, h) => Date.UTC(2026, 2, 13, 16 + h)), ...Array.from({ length: 6 }, (_, h) => Date.UTC(2026, 2, 15, 21 + h))];
    const { times, warnings } = read(cells, { column: { timeZone: "America/New_York" }, closed: [{ days: [5], from: "17:00" }, { days: [6] }, { days: [0], to: "17:00" }] });
    expect(warnings).toEqual([]);
    expect(at(times!.closed)).toEqual([["03-13T21:00", "03-15T21:00"]]);
  });
  it("leave a night with a row in it as it is, and say so only when every one has", () => {
    const one = read([...day(2), iso(2, 20), ...day(3), ...day(4)], { closed: [{ from: "18:00", to: "08:00" }] });
    expect(one.warnings).toEqual([]);
    expect(at(one.times!.closed)).toEqual([["03-03T18:00", "03-04T08:00"]]);
    const all = read([...day(2), iso(2, 20), ...day(3)], { closed: [{ from: "18:00", to: "08:00" }] });
    expect(texts(all.warnings)).toEqual([expect.stringContaining("time zone")]);
  });
  it("that no clock shows are named", () => {
    for (const bad of [{ from: "25:00" }, { days: [] }, { from: "9:75", to: "10:00" }, { from: "24:00" }]) expect(texts(read(day(2), { closed: [bad] }).warnings)).toEqual([expect.stringContaining("cannot be read")]);
  });
});

describe("a first row that is no real time (D224)", () => {
  const weekly: WeeklyHours[] = [{ from: "17:00", to: "08:00" }, { days: [6, 0] }];
  it("draws the rows without the timetable, at once, and says why", () => {
    const start = performance.now();
    for (const [cells, column] of [
      [["0001-01-01", "2026-03-02", "2026-03-03"], { grain: "day" }],
      [[0, Date.UTC(2026, 2, 2, 9), Date.UTC(2026, 2, 2, 10)], { grain: "hour", timeZone: "Europe/London" }],
      [["0001-01-01T00:00Z", "2026-03-02T09:00Z"], { grain: "hour" }],
    ] as [(string | number)[], Partial<Column>][]) {
      const { times, warnings } = read(cells, { column, closed: weekly });
      expect(times!.closed).toEqual([]);
      expect(texts(warnings)).toEqual(Array(2).fill(expect.stringContaining("Is the first row's time a real one?")));
      expect(timeScale(times!, 400).at(cells.length - 1)).toBeLessThanOrEqual(400);
    }
    // It took seconds, or threw, when each night of 2,000 years was a span.
    expect(performance.now() - start).toBeLessThan(1000);
  });
  it("leaves room for eighty years of days", () => {
    const cells = Array.from({ length: 29_000 }, (_, d) => Date.UTC(1946, 0, 7 + d)).filter((t) => ![0, 6].includes(new Date(t).getUTCDay())).map((t) => new Date(t).toISOString().slice(0, 10));
    const { times, warnings } = read(cells, { column: { grain: "day" }, closed: [{ days: [6, 0] }] });
    expect(warnings).toEqual([]);
    const scale = timeScale(times!, cells.length);
    expect(scale.at(20_000) - scale.at(19_999)).toBeCloseTo(1);
  });
});

it("a span that ends where it starts is told how to write a day (D224)", () => {
  const cells = ["2026-12-23", "2026-12-24", "2026-12-28"];
  expect(texts(read(cells, { column: { grain: "day" }, closed: [{ from: "2026-12-25", to: "2026-12-25" }] }).warnings)).toEqual([expect.stringContaining("the day after, for a whole day")]);
  expect(read(cells, { column: { grain: "day" }, closed: [{ from: "2026-12-25", to: "2026-12-26" }] }).times!.closed).toHaveLength(1);
});
