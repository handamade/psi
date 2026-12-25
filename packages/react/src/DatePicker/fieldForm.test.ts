import { describe, expect, it, vi } from "vitest";
import { fieldForm, momentSetting, place } from "./fieldForm.js";
import type { FormOptions } from "./fieldForm.js";

const form = (options: Partial<FormOptions> = {}) =>
  fieldForm({ locale: "en-GB", format: undefined, today: "2026-12-24", min: null, max: null, time: "minute", fallbackTime: "00:00", ...options });
const LOCALES =
  "af am ar ar-EG ar-MA az bg bn bs ca cs cy da de de-AT el en-AU en-CA en-GB en-IN en-US en-US-u-hc-h23 en-ZA es es-MX es-US et eu fa fi fil fr fr-CA gl gu he hi hr hu hy id is it ja ka kk km kn ko ky lo lt lv mk ml mn mr ms my nb ne nl pa pl pt-BR pt-PT ro ru si sk sl sq sr sv sw ta te th tr uk ur uz vi zh-CN zh-HK zh-TW zu".split(" ");

describe("a date and a time in one field (D210)", () => {
  it.each(LOCALES)("%s: reads back what it writes", (locale) => {
    for (const value of ["2026-12-24T14:03:12", "2026-04-03T00:00:00", "2026-04-03T12:59:01", "2026-11-09T01:10:09"]) {
      const { read, write } = form({ locale, time: "second" });
      expect(read(write(value), false)).toBe(value);
      const short = form({ locale });
      expect(short.read(short.write(value.slice(0, 16)), false)).toBe(value.slice(0, 16));
    }
  });

  it("is a date alone without a time", () => {
    const { read, write, placeholder } = form({ time: undefined });
    expect(write("2026-12-24")).toBe("24/12/2026");
    expect(placeholder).toBe("DD/MM/YYYY");
    expect(read("24/12/2026", false)).toBe("2026-12-24");
    expect(read("2026-12-24T14:03", true)).toBeUndefined();
  });

  it("goes with a format of the app's", () => {
    const { write, placeholder } = form({ format: "yyyy-MM-dd", time: "second" });
    expect(write("2026-12-24T14:03:12")).toBe("2026-12-24 14:03:12");
    expect(placeholder).toBe("YYYY-MM-DD HH:MM:SS");
  });

  it.each([
    ["en-GB", "24/12/2026 9:05", "2026-12-24T09:05"],
    ["en-GB", "24/12/2026, 09:05", "2026-12-24T09:05"],
    ["en-GB", "24.12.2026 09.05", "2026-12-24T09:05"],
    ["en-GB", "24 12 2026  9:05", "2026-12-24T09:05"],
    ["en-GB", "24122026 09:05", "2026-12-24T09:05"],
    ["en-GB", "2026-12-24T09:05", "2026-12-24T09:05"],
    ["en-GB", "2026-12-24 09:05:00", "2026-12-24T09:05"],
    ["en-US", "12/24/2026 9:05pm", "2026-12-24T21:05"],
    ["en-US", "2026-12-24T09:05", "2026-12-24T09:05"],
    ["en-US", "2026-12-24 09:05", "2026-12-24T09:05"],
    ["en-CA", "2026-12-24T09:05", "2026-12-24T09:05"],
    ["ko", "2026. 12. 24. 오후 9:05", "2026-12-24T21:05"],
    ["ja", "２０２６／１２／２４　０９：０５", "2026-12-24T09:05"],
  ])("%s reads %s", (locale, text, value) => {
    expect(form({ locale }).read(text, false)).toBe(value);
  });

  it.each([
    ["en-GB", "24/12/2026 24:00"],
    ["en-GB", "31/02/2026 09:05"],
    ["en-GB", "24/12/2026 09:05:12"],
    ["en-GB", "2026-12-24T09:05Z"],
    ["en-GB", "2026-12-24T09:05+02:00"],
    ["en-GB", "24/12 20:26"],
    ["en-GB", "09:05"],
    ["en-GB", "09:05 24/12/2026"],
    ["en-US", "12/24/2026 9:05"],
    // Its own order, whose time has a word for the half of the day.
    ["en-CA", "2026-12-24 09:05"],
  ])("%s does not read %s, finished or not", (locale, text) => {
    expect(form({ locale }).read(text, false)).toBeUndefined();
    expect(form({ locale }).read(text, true)).toBeUndefined();
  });

  it("fills in what is missing once the text is finished", () => {
    const { read } = form({ time: "second", fallbackTime: "23:59:59" });
    for (const [text, value] of [["24/12/2026", "2026-12-24T23:59:59"], ["24/12/26", "2026-12-24T23:59:59"], ["24/12/2026 14:03", "2026-12-24T14:03:00"], ["24/12/26 14:03:12", "2026-12-24T14:03:12"]] as const) {
      expect(read(text, false)).toBeUndefined();
      expect(read(text, true)).toBe(value);
    }
    expect(read(" ", false)).toBeNull();
  });

  it("moves only a time nobody gave into the limits", () => {
    const limits = { min: "2026-12-24T09:00", max: "2026-12-26T17:00" };
    const { read } = form(limits);
    expect(read("24/12/2026", true)).toBe("2026-12-24T09:00");
    expect(read("24/12/2026 08:00", true)).toBe("2026-12-24T08:00");
    expect(read("23/12/2026", true)).toBe("2026-12-23T00:00");
    expect(place("2026-12-26", "23:59", limits)).toBe("2026-12-26T17:00");
    expect(place("2026-12-25", "23:59", limits)).toBe("2026-12-25T23:59");
  });

  it("holds a value of another precision", () => {
    expect(form().fit("2026-12-24")).toBe("2026-12-24T00:00");
    expect(form().fit("2026-12-24T14:03:59")).toBe("2026-12-24T14:03");
    expect(form({ time: undefined }).fit("2026-12-24T14:03")).toBe("2026-12-24");
  });

  it("takes a value from a prop, and none with a zone", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(momentSetting("X", "2026-12-24T14:03:12.5", "second", "00:00:00")).toBe("2026-12-24T14:03:12");
    expect(momentSetting("X", "2026-12-24", "second", "23:59:59")).toBe("2026-12-24T23:59:59");
    expect(momentSetting("X", "", "second", "23:59:59")).toBeNull();
    expect(error).not.toHaveBeenCalled();
    expect(momentSetting("X", "2026-12-24T14:03Z", "minute", "00:00")).toBeNull();
    expect(error).toHaveBeenCalledWith(expect.stringContaining("with no zone"));
    expect(momentSetting("X", "2026-02-31T14:03", "minute", "00:00")).toBeNull();
    expect(momentSetting("X", "2026-12-24", undefined, "00:00")).toBe("2026-12-24");
    error.mockRestore();
  });
});
