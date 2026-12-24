import { describe, expect, it, vi } from "vitest";
import { placeholderOf, patternOf, readDate, writeDate } from "./dateText.js";

const read = (text: string, locale = "en-GB", options: Partial<Parameters<typeof readDate>[2]> = {}) =>
  readDate(text, patternOf(locale), { settled: false, today: "2026-12-24", min: null, max: null, ...options });

describe("the typed form (D203)", () => {
  it.each([
    ["en-GB", "24/12/2026", "DD/MM/YYYY"],
    ["en-US", "12/24/2026", "MM/DD/YYYY"],
    ["de", "24.12.2026", "TT.MM.JJJJ"],
    ["fr", "24/12/2026", "JJ/MM/AAAA"],
    ["sv", "2026-12-24", "ÅÅÅÅ-MM-DD"],
    ["hu", "2026. 12. 24", "ÉÉÉÉ. HH. NN"],
    ["bg", "24.12.2026", "ДД.ММ.ГГГГ"],
    ["ja", "2026/12/24", "年/月/日"],
    ["th", "24/12/2026", "วัน/เดือน/ปี"],
    ["ar-EG", "٢٤/١٢/٢٠٢٦", "يوم/الشهر/السنة"],
  ])("in %s is %s, and the hint %s", (locale, text, hint) => {
    const pattern = patternOf(locale);
    expect(writeDate("2026-12-24", pattern)).toBe(text);
    expect(placeholderOf(pattern, locale)).toBe(hint);
    expect(read(text, locale)).toBe("2026-12-24");
  });

  it("can be set by the app", () => {
    const pattern = patternOf("en-US", "yyyy-MM-dd");
    expect(writeDate("2026-02-03", pattern)).toBe("2026-02-03");
    expect(placeholderOf(pattern, "en-US")).toBe("YYYY-MM-DD");
    expect(writeDate("2026-02-03", patternOf("de", "d.M.yyyy"))).toBe("3.2.2026");
  });

  it("falls back to the locale's when the app's is no such form", () => {
    expect(patternOf("en-GB", "dd MMM yyyy")).toEqual(patternOf("en-GB"));
    expect(patternOf("en-GB", "MM/yyyy")).toEqual(patternOf("en-GB"));
    expect(patternOf("en-GB", "ddMMyyyy")).toEqual(patternOf("en-GB"));
  });
});

describe("every form it writes, it reads (D203 review)", () => {
  it.each(["ky", "en-GB", "en-US", "de", "ja", "ko", "hu", "ar-EG", "fa", "he", "bg", "sv", "lt", "zh-TW"])("%s", (locale) => {
    const pattern = patternOf(locale);
    for (const date of ["2026-04-03", "2026-12-24"]) expect(read(writeDate(date, pattern), locale)).toBe(date);
  });

  it("refuses a format it would misread or could not read, and says so", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const refused = ["yyyy/dd/MM", "dd/yyyy/MM", "dd|MM|yyyy", "dd_MM_yyyy", "dd:MM:yyyy"];
    for (const format of refused) expect(writeDate("2026-04-03", patternOf("en-GB", format))).toBe("03/04/2026");
    expect(error).toHaveBeenCalledTimes(refused.length);
    expect(writeDate("2026-04-03", patternOf("en-GB", "d. M. yyyy"))).toBe("3. 4. 2026");
    error.mockRestore();
  });
});

describe("reading (D203)", () => {
  it.each(["3/4/2026", "03.04.2026", "3-4-2026", " 3 4 2026 ", "03/04/2026", "03042026", "2026-04-03", "2026/4/3", "03–04–2026"])(
    "reads %j as 3 April",
    (text) => expect(read(text)).toBe("2026-04-03"),
  );

  it("follows the locale's order", () => {
    expect(read("3/4/2026", "en-US")).toBe("2026-03-04");
    expect(read("03042026", "en-US")).toBe("2026-03-04");
    expect(read("20260403", "sv")).toBe("2026-04-03");
  });

  it.each(["", "   "])("reads %j as empty", (text) => expect(read(text)).toBeNull());

  it.each([
    "31/02/2026", "24/13/2026", "24/12", "24", "24/12/202", "tomorrow", "24 Dec 2026", "1/2/3/2026", "-3/4/2026", "24/12/0026", "2412/2026", "03//04/2026x",
  ])("does not guess at %j", (text) => expect(read(text, "en-GB", { settled: true })).toBeUndefined());

  it("does not guess at a year in the wrong place", () => {
    expect(read("24/12/2026", "sv")).toBeUndefined();
  });

  it("reads digits of other scripts, and drops direction marks", () => {
    expect(read("٢٤‏/١٢‏/٢٠٢٦", "en-GB")).toBe("2026-12-24");
    expect(read("۲۴/۱۲/۲۰۲۶", "en-GB")).toBe("2026-12-24");
    expect(read("２４/１２/２０２６", "en-GB")).toBe("2026-12-24");
  });
});

describe("a two-digit year (D203)", () => {
  it("is not read until the field is left", () => {
    expect(read("24/12/20")).toBeUndefined();
    expect(read("24/12/20", "en-GB", { settled: true })).toBe("2020-12-24");
  });

  it("is within 80 years back and 19 ahead", () => {
    const settled = (text: string) => read(text, "en-GB", { settled: true });
    expect(settled("1/6/45")).toBe("2045-06-01");
    expect(settled("1/6/46")).toBe("1946-06-01");
    expect(settled("1/6/99")).toBe("1999-06-01");
  });

  it("takes the other century when only that one is allowed", () => {
    expect(read("1/6/50", "en-GB", { settled: true, min: "2026-12-24" })).toBe("2050-06-01");
    expect(read("1/6/30", "en-GB", { settled: true, max: "2026-12-24" })).toBe("1930-06-01");
    // Neither is: the nearer, with its problem.
    expect(read("1/6/30", "en-GB", { settled: true, min: "2026-12-24", max: "2027-12-24" })).toBe("2030-06-01");
  });

  it("counts first where the year is first", () => {
    expect(read("26-12-24", "sv", { settled: true })).toBe("2026-12-24");
  });
});
