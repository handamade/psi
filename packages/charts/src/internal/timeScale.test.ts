import { describe, expect, it } from "vitest";
import type { Column, TimeSpan, TypedTable } from "../types";
import { readTimes, timeScale } from "./timeScale";

const HOUR = 3_600_000;
const iso = (day: number, hour: number, minute = 0) => new Date(Date.UTC(2026, 2, day, hour, minute)).toISOString();
const day = (d: number, hours = 10) => Array.from({ length: hours }, (_, h) => iso(d, 8 + h));
const night = (d: number): TimeSpan => ({ from: iso(d, 18), to: iso(d + 1, 8) });

function read(cells: (string | number | null)[], options: { closed?: TimeSpan[]; column?: Partial<Column>; zone?: string } = {}) {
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
    expect(texts(month.warnings)).toEqual([expect.stringContaining('spacing="time" needs times within a day, and column "t" has none')]);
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
