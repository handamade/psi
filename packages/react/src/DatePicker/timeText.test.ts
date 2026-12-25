import { describe, expect, it } from "vitest";
import { fitTime, readTime, timePatternOf, timePlaceholder, writeTime } from "./timeText.js";

const read = (locale: string, text: string, { precision = "minute" as "minute" | "second", settled = true, clock24 = false } = {}) =>
  readTime(text, timePatternOf(locale), { precision, settled, clock24 });

describe("a time as text (D210)", () => {
  it.each([
    ["en-GB", "14:03:12"],
    ["de", "14:03:12"],
    ["fi", "14.03.12"],
    // Letters for separators: a colon instead.
    ["fr-CA", "14:03:12"],
    ["en-US", "02:03:12 PM"],
    ["en-US-u-hc-h23", "14:03:12"],
    ["en-CA", "02:03:12 p.m."],
    ["ko", "오후 02:03:12"],
    ["zh-TW", "下午02:03:12"],
    ["fa", "۱۴:۰۳:۱۲"],
  ])("%s writes %s", (locale, text) => {
    expect(writeTime("14:03:12", timePatternOf(locale))).toBe(text);
    expect(read(locale, text, { precision: "second" })).toBe("14:03:12");
  });

  it("midnight and noon on a 12 hour clock", () => {
    const pattern = timePatternOf("en-US");
    expect(writeTime("00:05", pattern)).toBe("12:05 AM");
    expect(writeTime("12:05", pattern)).toBe("12:05 PM");
    expect(read("en-US", "12:05 am")).toBe("00:05");
    expect(read("en-US", "12:05 pm")).toBe("12:05");
  });

  it.each([
    ["en-GB", "9:05", "09:05"],
    ["en-GB", "9.05", "09:05"],
    ["en-GB", "0:00", "00:00"],
    ["en-GB", "2:03 pm", "14:03"],
    ["en-US", "2:03PM", "14:03"],
    ["en-US", "2:03 p", "14:03"],
    ["en-US", "2:03 a.m.", "02:03"],
    ["en-US", "PM 2:03", "14:03"],
    ["en-US", "14:03", "14:03"],
    ["en-US", "0:03", "00:03"],
    ["ko", "오전 9:05", "09:05"],
    ["ja", "１４：０３", "14:03"],
    ["en-GB", "14:03:00", "14:03"],
  ])("%s reads %s", (locale, text, time) => {
    expect(read(locale, text)).toBe(time);
  });

  it.each([
    // Morning or afternoon?
    ["en-US", "2:03"],
    ["en-US", "12:03"],
    ["en-US", "14:03 PM"],
    ["en-US", "0:03 AM"],
    ["en-US", "2:03 xm"],
    ["en-US", "AM 2:03 PM"],
    ["en-GB", "24:00"],
    ["en-GB", "14:60"],
    ["en-GB", "14:3"],
    ["en-GB", "14"],
    ["en-GB", "14:03Z"],
    ["en-GB", "14:03+02:00"],
    // Seconds that a field to the minute would drop.
    ["en-GB", "14:03:12"],
    ["en-GB", ""],
  ])("%s does not read %j", (locale, text) => {
    expect(read(locale, text)).toBeUndefined();
  });

  it("counts a time without its seconds once it is finished", () => {
    expect(read("en-GB", "14:03", { precision: "second", settled: false })).toBeUndefined();
    expect(read("en-GB", "14:03", { precision: "second" })).toBe("14:03:00");
  });

  it("takes the 24 hour clock where the text says so", () => {
    expect(read("en-US", "02:03", { clock24: true })).toBe("02:03");
  });

  it("is cut or filled to its precision, never rounded", () => {
    expect(fitTime("14:03:59", "minute")).toBe("14:03");
    expect(fitTime("14:03", "second")).toBe("14:03:00");
    expect(fitTime("14:03:12.987", "second")).toBe("14:03:12");
    expect(fitTime("25:00", "minute")).toBeNull();
    expect(fitTime("14:03Z", "minute")).toBeNull();
  });

  it("has a placeholder in the locale's letters, and no letter for two things", () => {
    expect(timePlaceholder(timePatternOf("en-GB"), "en-GB", "second")).toBe("HH:MM:SS");
    expect(timePlaceholder(timePatternOf("en-US"), "en-US", "minute")).toBe("HH:MM AM");
    // Stunde and Sekunde.
    expect(timePlaceholder(timePatternOf("de"), "de", "second")).toBe("HH:MM:SS");
    expect(timePlaceholder(timePatternOf("ja"), "ja", "minute")).toBe("時:分");
  });
});
