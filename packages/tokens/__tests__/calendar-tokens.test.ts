import { describe, expect, it } from "vitest";
import { calendarVars } from "../src/components/calendar.js";
import { compactVars } from "../src/components/density.js";
import { componentVars } from "../src/components/registry.js";
import { componentTextPairs } from "../src/component-text.js";

describe("calendar tokens (D203)", () => {
  it("is registered, and a compact day is still a 24px target", () => {
    expect(componentVars.calendar).toBe(calendarVars);
    const compact = compactVars(componentVars);
    expect(compact["--psi-calendar-day-size"]).toEqual({ default: "var(--psi-size-32)", compact: "var(--psi-size-24)" });
    expect(compact["--psi-calendar-font"]!.compact).toBe("var(--psi-text-12-16-regular)");
    expect(compact["--psi-calendar-title-font"]!.compact).toBe("var(--psi-text-12-16-medium)");
    expect(compact["--psi-calendar-gap"]!.compact).toBe("var(--psi-space-6)");
  });

  it("holds a day's number on every fill it is drawn on", () => {
    const pairs = componentTextPairs({ calendar: calendarVars });
    const on = (token: string) => pairs.filter((p) => p.token === token).map((p) => p.surface);
    expect(on("calendar-day-fg")).toEqual(["bg-primary", "bg-secondary", "calendar-day-bg-hover", "calendar-day-bg-range"]);
    expect(on("calendar-day-fg-selected")).toEqual(["calendar-day-bg-selected"]);
    expect(on("calendar-day-fg-disabled")).toEqual([]);
    expect(pairs.filter((p) => p.token === "calendar-mark-fg").every((p) => p.minRatio === 3)).toBe(true);
  });
});
