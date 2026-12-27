import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderToString } from "react-dom/server";
import { PsiProvider } from "../PsiProvider/PsiProvider.js";
import { DatePicker } from "./DatePicker.js";
import type { DatePickerProps } from "./DatePicker.js";
import { DateRangePicker } from "./DateRangePicker.js";
import type { DateRangePickerProps } from "./DateRangePicker.js";
import { place } from "./fieldForm.js";
import { stepTime, timeParts, unitAt } from "./timeText.js";

/** Times that are off, arrows that step a time, and the quick choice in force (D226). */
const box = (name: string) => screen.getByRole<HTMLInputElement>("textbox", { name, hidden: true });
const choice = (name: string) => screen.getByRole("button", { name });
const open = () => userEvent.click(screen.getByRole("button", { name: /^Choose dates?/ }));
const day = (date: string) => document.querySelector<HTMLButtonElement>(`[data-date="${date}"]`)!;
const single = (props: DatePickerProps) => <DatePicker aria-label="Date" locale="en-GB" today="2026-12-24" {...props} />;
const range = (props: DateRangePickerProps) => <DateRangePicker aria-label="Period" locale="en-GB" today="2026-12-24" {...props} />;
const office = (time: string) => time < "09:00" || time >= "17:00";
const closed = (time: string) => office(time) && "Open from 09:00 to 17:00.";

afterEach(() => vi.restoreAllMocks());

describe("a time nobody gave moves to the nearest that is on", () => {
  const limits = { min: null, max: null, isTimeOff: office };
  it.each([
    ["forwards for a start", "00:00", {}, "09:00"],
    ["backwards for an end", "23:59", { latest: true }, "16:59"],
    ["and keeps its seconds", "23:59:59", { latest: true }, "16:59:59"],
    ["not when it is on", "12:30", {}, "12:30"],
    ["the other way when there is none ahead", "18:00", {}, "16:59"],
    ["inside `min`", "00:00", { min: "2026-12-24T10:15" }, "10:15"],
    ["not past `max`", "18:00", { max: "2026-12-24T12:00" }, "12:00"],
    ["and stays when all are off", "08:00", { isTimeOff: () => true }, "08:00"],
  ])("%s", (_, time, more, expected) => {
    expect(place("2026-12-24", time, { ...limits, ...more })).toBe(`2026-12-24T${expected}`);
  });

  it("from a pressed day, on a date and on both ends of a range", async () => {
    const onValueChange = vi.fn();
    const { unmount } = render(single({ time: "minute", isTimeUnavailable: office, onValueChange }));
    await open();
    await userEvent.click(day("2026-12-22"));
    expect(onValueChange.mock.lastCall![0]).toBe("2026-12-22T09:00");
    unmount();
    render(range({ time: "minute", isTimeUnavailable: office, onValueChange }));
    await open();
    await userEvent.click(day("2026-12-21"));
    await userEvent.click(day("2026-12-22"));
    expect(onValueChange.mock.lastCall![0]).toEqual({ start: "2026-12-21T09:00", end: "2026-12-22T16:59" });
  });
});

describe("a time that is off", () => {
  it("is the problem `unavailable`, is not moved when typed, and keeps the form from being sent", async () => {
    const onProblemChange = vi.fn();
    render(<form>{single({ time: "minute", isTimeUnavailable: office, onProblemChange })}</form>);
    await userEvent.type(box("Date"), "22/12/2026 18:00");
    await userEvent.tab();
    expect(box("Date")).toHaveValue("22/12/2026 18:00");
    expect(onProblemChange.mock.lastCall![0]).toBe("unavailable");
    expect(box("Date").validationMessage).toBe("Choose another time.");
    expect(document.querySelector("form")!.checkValidity()).toBe(false);
  });

  it("a day that is off keeps the day's message", () => {
    render(single({ time: "minute", isTimeUnavailable: office, isDateUnavailable: () => true, defaultValue: "2026-12-22T18:00" }));
    expect(box("Date").validationMessage).not.toBe("Choose another time.");
    expect(box("Date").validationMessage).not.toBe("");
  });

  it("the app's own message wins", () => {
    render(single({ time: "minute", isTimeUnavailable: office, problemMessage: (p) => `own ${p}`, defaultValue: "2026-12-22T18:00" }));
    expect(box("Date").validationMessage).toBe("own unavailable");
  });

  it("is asked with the time, its day and the end", () => {
    const isTimeUnavailable = vi.fn(() => false);
    render(range({ time: "second", isTimeUnavailable, defaultValue: { start: "2026-12-21T10:00:00", end: "2026-12-22T11:00:00" } }));
    expect(isTimeUnavailable).toHaveBeenCalledWith("10:00:00", "2026-12-21", "start");
    expect(isTimeUnavailable).toHaveBeenCalledWith("11:00:00", "2026-12-22", "end");
  });

  it("is not asked without `time`", () => {
    const isTimeUnavailable = vi.fn(() => true);
    render(single({ isTimeUnavailable, defaultValue: "2026-12-22" }));
    expect(isTimeUnavailable).not.toHaveBeenCalled();
    expect(box("Date").validationMessage).toBe("");
  });

  it("the panel marks the field, gives the reason once, and still closes", async () => {
    render(range({ time: "minute", isTimeUnavailable: closed, defaultValue: { start: "2026-12-21T08:00", end: "2026-12-22T18:00" } }));
    await open();
    const times = [...document.querySelectorAll<HTMLInputElement>("[data-psi-date-time]")];
    expect(times.map((el) => el.getAttribute("aria-invalid"))).toEqual(["true", "true"]);
    for (const el of times) expect(el).toHaveAccessibleDescription("Open from 09:00 to 17:00.");
    expect(document.querySelectorAll("[data-psi-date-time-reason]")).toHaveLength(1);
    await userEvent.click(document.querySelector("[data-psi-date-done]")!);
    expect(screen.getByRole("button", { name: /^Choose dates?/ })).toHaveAttribute("aria-expanded", "false");
  });

  it("no reason, no line", async () => {
    render(single({ time: "minute", isTimeUnavailable: office, defaultValue: "2026-12-21T08:00" }));
    await open();
    expect(document.querySelector("[data-psi-date-time]")).toHaveAttribute("aria-invalid", "true");
    expect(document.querySelector("[data-psi-date-time-reason]")).toBeNull();
  });
});

describe("a time that the reader gave", () => {
  const time = () => document.querySelector<HTMLInputElement>("[data-psi-date-time]")!;

  it("before the day stays, and its problem shows", async () => {
    const onValueChange = vi.fn();
    render(single({ time: "minute", isTimeUnavailable: office, onValueChange }));
    await open();
    await userEvent.clear(time());
    await userEvent.type(time(), "18:00");
    await userEvent.click(day("2026-12-22"));
    expect(onValueChange.mock.lastCall!.slice(0, 2)).toEqual(["2026-12-22T18:00", "unavailable"]);
  });

  it("stays when another day is pressed; one that Psi put there is looked for again", async () => {
    const onValueChange = vi.fn();
    const early = (t: string, date: string) => t < "09:00" || t >= (date === "2026-12-23" ? "15:00" : "17:00");
    render(range({ time: "minute", isTimeUnavailable: early, onValueChange }));
    const pick = async (first: string, last: string) => {
      await userEvent.click(day(first));
      await userEvent.click(day(last));
      return onValueChange.mock.lastCall![0];
    };
    await open();
    expect(await pick("2026-12-21", "2026-12-22")).toEqual({ start: "2026-12-21T09:00", end: "2026-12-22T16:59" });
    expect(await pick("2026-12-21", "2026-12-23")).toEqual({ start: "2026-12-21T09:00", end: "2026-12-23T14:59" });
    const last = document.querySelectorAll<HTMLInputElement>("[data-psi-date-time]")[1]!;
    await userEvent.clear(last);
    await userEvent.type(last, "18:00");
    expect(await pick("2026-12-21", "2026-12-22")).toEqual({ start: "2026-12-21T09:00", end: "2026-12-22T18:00" });
  });

  it("leaves its day chosen in a range's calendar, so the next press starts anew", async () => {
    const onValueChange = vi.fn();
    render(range({ time: "minute", isTimeUnavailable: office, onValueChange, defaultValue: { start: "2026-12-21T08:00", end: "2026-12-23T18:00" } }));
    await open();
    expect(day("2026-12-21").closest("[aria-selected]")).toHaveAttribute("aria-selected", "true");
    expect(day("2026-12-23").closest("[aria-selected]")).toHaveAttribute("aria-selected", "true");
    await userEvent.click(day("2026-12-28"));
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it("is asked about once in a drawing", () => {
    const isTimeUnavailable = vi.fn(() => true);
    const today = { label: "Today", value: "2026-12-24" };
    render(single({ time: "minute", isTimeUnavailable, presets: [today, { ...today, label: "Again" }, { ...today, label: "Third" }] }));
    expect(isTimeUnavailable.mock.calls.length).toBeLessThanOrEqual(2 * 24 * 60);
  });

  it("has its reason said in the open panel, and not once it is closed", async () => {
    const onAnnounce = vi.fn();
    render(<PsiProvider onAnnounce={onAnnounce}>{single({ time: "minute", isTimeUnavailable: closed, defaultValue: "2026-12-22T10:00" })}</PsiProvider>);
    const reasons = () => onAnnounce.mock.calls.filter(([text]) => String(text).includes("Open from")).length;
    await open();
    await userEvent.clear(time());
    await userEvent.type(time(), "18:00");
    expect(reasons()).toBe(1);
    await userEvent.clear(time());
    await userEvent.type(time(), "10:00");
    await userEvent.click(document.querySelector("[data-psi-date-done]")!);
    await userEvent.clear(box("Date"));
    await userEvent.type(box("Date"), "22/12/2026 18:00");
    expect(reasons()).toBe(1);
  });
});

describe("the parts of a time", () => {
  it("are found in any order and script", () => {
    const units = (text: string) => timeParts(text).map(({ unit, start, end }) => [unit, text.slice(start, end)]);
    expect(units("14:03:12")).toEqual([["hour", "14"], ["minute", "03"], ["second", "12"]]);
    expect(units("02:03 p.m.")).toEqual([["hour", "02"], ["minute", "03"], ["period", "p.m."]]);
    expect(units("오후 02:03")).toEqual([["period", "오후"], ["hour", "02"], ["minute", "03"]]);
    expect(units("۱۴:۰۳")).toEqual([["hour", "۱۴"], ["minute", "۰۳"]]);
  });

  it.each([
    [0, 5, "hour"], [0, 0, "hour"], [2, 2, "hour"], [3, 3, "minute"], [5, 5, "minute"], [3, 5, "minute"],
  ])("a caret from %i to %i is in the %s", (from, to, unit) => expect(unitAt("14:03", from, to)).toBe(unit));

  const any = () => true;
  it.each([
    ["09:59", "minute", 1, any, "10:00"],
    ["10:00", "minute", -1, any, "09:59"],
    ["09:59:59", "second", 1, any, "10:00:00"],
    ["02:03", "period", 1, any, "14:03"],
    ["14:03", "period", 1, any, null],
    ["23:30", "hour", 1, any, null],
    ["00:00", "minute", -1, any, null],
    ["11:30", "hour", 1, (t: string) => t < "12:00" || t >= "14:00", "14:30"],
  ] as const)("%s, one %s by %i", (time, unit, by, allows, next) => expect(stepTime(time, unit, by, allows)).toBe(next));
});

describe("arrows step the time in the panel", () => {
  const start = async (props: DatePickerProps) => {
    const onValueChange = vi.fn();
    render(single({ time: "minute", onValueChange, ...props }));
    await open();
    const el = document.querySelector<HTMLInputElement>("[data-psi-date-time]")!;
    el.focus();
    return { el, last: () => onValueChange.mock.lastCall?.[0], onValueChange };
  };
  const selected = (el: HTMLInputElement) => el.value.slice(el.selectionStart!, el.selectionEnd!);

  it("the part the caret is in, which stays selected", async () => {
    const { el, last } = await start({ defaultValue: "2026-12-24T09:59" });
    el.setSelectionRange(4, 4);
    await userEvent.keyboard("{ArrowUp}");
    expect([el.value, selected(el), last()]).toEqual(["10:00", "00", "2026-12-24T10:00"]);
    await userEvent.keyboard("{ArrowDown}{ArrowDown}");
    expect([el.value, selected(el), last()]).toEqual(["09:58", "58", "2026-12-24T09:58"]);
    el.select();
    await userEvent.keyboard("{ArrowUp}");
    expect([el.value, selected(el)]).toEqual(["10:58", "10"]);
  });

  it("stops at `max`, passes over what is off, and reports nothing where it stops", async () => {
    const { el, last, onValueChange } = await start({
      defaultValue: "2026-12-24T11:30", max: "2026-12-24T15:00", isTimeUnavailable: (t) => t >= "12:00" && t < "14:00",
    });
    el.setSelectionRange(0, 0);
    await userEvent.keyboard("{ArrowUp}");
    expect(last()).toBe("2026-12-24T14:30");
    const calls = onValueChange.mock.calls.length;
    await userEvent.keyboard("{ArrowUp}");
    expect(el).toHaveValue("14:30");
    expect(onValueChange).toHaveBeenCalledTimes(calls);
  });

  it("not with a modifier, and not in text that is no time", async () => {
    const { el, onValueChange } = await start({ defaultValue: "2026-12-24T11:30" });
    expect(fireEvent.keyDown(el, { key: "ArrowUp", shiftKey: true })).toBe(true);
    await userEvent.clear(el);
    await userEvent.type(el, "1x");
    onValueChange.mockClear();
    expect(fireEvent.keyDown(el, { key: "ArrowUp" })).toBe(true);
    expect(el).toHaveValue("1x");
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it("before there is a day, and the pressed day takes it", async () => {
    const { el, last } = await start({ fallbackTime: "09:00" });
    el.setSelectionRange(0, 0);
    await userEvent.keyboard("{ArrowUp}");
    expect(el).toHaveValue("10:00");
    await userEvent.click(day("2026-12-22"));
    expect(last()).toBe("2026-12-22T10:00");
  });
});

describe("the quick choice in force", () => {
  const marked = () => screen.getAllByRole("button").filter((b) => b.getAttribute("aria-current") === "true").map((b) => b.textContent);
  const presets = [
    { label: "Today", value: (today: string) => today },
    { label: "Also today", value: "2026-12-24" },
    { label: "Christmas", value: "2026-12-25" },
    { label: "None", value: null },
  ];

  it("is the one whose date the field holds, however it came there, and one at most", async () => {
    render(single({ presets, defaultValue: "2026-12-24" }));
    expect(marked()).toEqual(["Today"]);
    await userEvent.click(choice("Also today"));
    expect(marked()).toEqual(["Also today"]);
    await userEvent.clear(box("Date"));
    expect(marked()).toEqual(["None"]);
    await userEvent.type(box("Date"), "25/12/2026");
    expect(marked()).toEqual(["Christmas"]);
    await userEvent.type(box("Date"), "x");
    expect(marked()).toEqual([]);
  });

  it("one made from the clock stays until the value changes", async () => {
    let calls = 0;
    const clock = [{ label: "Now", value: () => `2026-12-24T10:00:${String(calls++ % 60).padStart(2, "0")}` }];
    render(single({ time: "second", presets: clock }));
    expect(marked()).toEqual([]);
    await userEvent.click(choice("Now"));
    expect(marked()).toEqual(["Now"]);
    await userEvent.type(box("Date"), "{Backspace}");
    expect(marked()).toEqual([]);
  });

  it("one that throws while drawing is not in force, and breaks nothing", () => {
    render(single({ presets: [{ label: "Bad", value: () => { throw new Error("not yet"); } }, ...presets], defaultValue: "2026-12-25" }));
    expect(marked()).toEqual(["Christmas"]);
  });

  it("one that gives no date is not in force in an empty field, and says so only when it is pressed", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    render(single({ presets: [{ label: "Wrong", value: () => "24/12/2026" }] }));
    expect(marked()).toEqual([]);
    expect(error).not.toHaveBeenCalled();
    await userEvent.click(choice("Wrong"));
    expect(error).toHaveBeenCalledWith(expect.stringMatching(/"24\/12\/2026" is not a date/));
  });

  it("on a range, both ends count", async () => {
    const week = { start: "2026-12-21", end: "2026-12-27" };
    render(range({ presets: [{ label: "Week", value: week }], defaultValue: { ...week, end: null } }));
    expect(marked()).toEqual([]);
    await userEvent.click(choice("Week"));
    expect(marked()).toEqual(["Week"]);
  });

  it("a server draws it without the clock", () => {
    const value = vi.fn((today: string, now: string) => (now ? today : null));
    renderToString(single({ presets: [{ label: "Today", value }] }));
    expect(value).toHaveBeenCalledWith("2026-12-24", "2026-12-24T00:00:00");
  });
});
