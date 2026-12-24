import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { PsiProvider } from "../PsiProvider/PsiProvider.js";
import { Calendar } from "./Calendar.js";
import type { CalendarProps } from "./Calendar.js";

const TODAY = "2026-12-24";
const setup = (props: Partial<CalendarProps> = {}) =>
  render(<Calendar aria-label="Trade date" locale="en-GB" today={TODAY} {...props} />);
const day = (date: string) => document.querySelector<HTMLButtonElement>(`[data-date="${date}"]`)!;
const tabStops = () => Array.from(document.querySelectorAll<HTMLElement>('[role="gridcell"][tabindex="0"]'), (el) => el.dataset.date);
const press = (key: string, options = {}) => fireEvent.keyDown(document.activeElement!, { key, ...options });
const focused = () => (document.activeElement as HTMLElement).dataset.date;
const month = () => screen.getByRole("grid");

describe("Calendar (D203)", () => {
  it("is a grid named by its month, with the locale's columns", () => {
    setup();
    expect(screen.getByRole("group", { name: "Trade date" })).toBeInTheDocument();
    expect(screen.getByRole("grid", { name: "December 2026" })).toBeInTheDocument();
    expect(screen.getAllByRole("columnheader").map((h) => [h.textContent, h.getAttribute("aria-label")])[0]).toEqual(["Mon", "Monday"]);
    // 1 December 2026 is a Tuesday: one empty cell before it.
    const first = screen.getAllByRole("row")[1]!;
    expect(within(first).getAllByRole("gridcell").map((c) => c.textContent)).toEqual(["", "1", "2", "3", "4", "5", "6"]);
    expect(day("2026-12-24").getAttribute("aria-label")).toMatch(/^Thursday,? 24 December 2026$/);
    expect(day("2026-12-24")).toHaveAttribute("aria-current", "date");
  });

  it("starts the week where the app says", () => {
    setup({ firstDayOfWeek: 0 });
    expect(screen.getAllByRole("columnheader")[0]).toHaveTextContent("Sun");
    const first = screen.getAllByRole("row")[1]!;
    expect(within(first).getAllByRole("gridcell").map((c) => c.textContent)).toEqual(["", "", "1", "2", "3", "4", "5"]);
  });

  it("opens at the value and has one tab stop", () => {
    setup({ defaultValue: "2027-03-15" });
    expect(month()).toHaveAccessibleName("March 2027");
    expect(tabStops()).toEqual(["2027-03-15"]);
    expect(day("2027-03-15")).toHaveAttribute("aria-selected", "true");
    expect(day("2027-03-16")).not.toHaveAttribute("aria-selected");
  });

  it("opens at today without one, moved into the limits", () => {
    const { unmount } = setup();
    expect(tabStops()).toEqual([TODAY]);
    unmount();
    setup({ min: "2027-02-10" });
    expect(month()).toHaveAccessibleName("February 2027");
    expect(tabStops()).toEqual(["2027-02-10"]);
  });

  it("chooses a day by itself, and reports it", async () => {
    const onValueChange = vi.fn();
    setup({ onValueChange });
    await userEvent.click(day("2026-12-10"));
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith("2026-12-10");
    expect(day("2026-12-10")).toHaveAttribute("aria-selected", "true");
    expect(tabStops()).toEqual(["2026-12-10"]);
  });

  it("leaves a controlled value to the app", async () => {
    const onValueChange = vi.fn();
    const { rerender } = setup({ value: "2026-12-01", onValueChange });
    await userEvent.click(day("2026-12-10"));
    expect(day("2026-12-01")).toHaveAttribute("aria-selected", "true");
    rerender(<Calendar locale="en-GB" today={TODAY} value="2027-01-05" />);
    expect(month()).toHaveAccessibleName("January 2027");
  });

  it("moves by the keyboard", () => {
    setup();
    act(() => day(TODAY).focus());
    const steps: [string, object, string][] = [
      ["ArrowRight", {}, "2026-12-25"],
      ["ArrowLeft", {}, "2026-12-24"],
      ["ArrowDown", {}, "2026-12-31"],
      ["ArrowDown", {}, "2027-01-07"],
      ["ArrowUp", {}, "2026-12-31"],
      ["Home", {}, "2026-12-28"],
      ["End", {}, "2027-01-03"],
      ["PageDown", {}, "2027-02-03"],
      ["PageUp", {}, "2027-01-03"],
      ["PageDown", { shiftKey: true }, "2028-01-03"],
      ["PageUp", { shiftKey: true }, "2027-01-03"],
    ];
    for (const [key, options, to] of steps) {
      press(key, options);
      expect([key, focused()]).toEqual([key, to]);
    }
    expect(tabStops()).toEqual(["2027-01-03"]);
  });

  it("follows the text direction", () => {
    render(<div dir="rtl" style={{ direction: "rtl" }}><Calendar locale="he" today={TODAY} /></div>);
    act(() => day(TODAY).focus());
    press("ArrowLeft");
    expect(focused()).toBe("2026-12-25");
  });

  it("leaves other keys and the browser's own shortcuts alone", () => {
    setup();
    act(() => day(TODAY).focus());
    expect(press("ArrowLeft", { altKey: true })).toBe(true);
    expect(press("PageDown", { ctrlKey: true })).toBe(true);
    expect(press("ArrowRight", { shiftKey: true })).toBe(true);
    expect(press("a")).toBe(true);
    expect(focused()).toBe(TODAY);
    expect(press("ArrowRight")).toBe(false);
  });

  it("reaches a switched-off day, says so, and does not choose it", async () => {
    const onValueChange = vi.fn();
    const seen = new Set<string>();
    setup({
      onValueChange,
      isDateUnavailable: (date, weekday) => {
        seen.add(`${date} ${weekday}`);
        return weekday === 0 || weekday === 6;
      },
    });
    expect(seen).toContain("2026-12-26 6");
    act(() => day("2026-12-25").focus());
    press("ArrowRight");
    expect(focused()).toBe("2026-12-26");
    expect(day("2026-12-26")).toHaveAttribute("aria-disabled", "true");
    expect(day("2026-12-26")).not.toBeDisabled();
    await userEvent.click(day("2026-12-26"));
    await userEvent.keyboard("{Enter}");
    expect(onValueChange).not.toHaveBeenCalled();
    await userEvent.click(day("2026-12-28"));
    expect(onValueChange).toHaveBeenCalledOnce();
  });

  it("reaches every day of the months it shows, and no other month", async () => {
    setup({ min: "2026-12-10", max: "2027-01-15", defaultValue: "2026-12-12" });
    expect(day("2026-12-09")).toHaveAttribute("aria-disabled", "true");
    expect(day("2026-12-10")).not.toHaveAttribute("aria-disabled");
    act(() => day("2026-12-12").focus());
    press("PageUp");
    expect(focused()).toBe("2026-12-01");
    press("PageDown", { shiftKey: true });
    expect(focused()).toBe("2027-01-31");
    expect(day("2027-01-16")).toHaveAttribute("aria-disabled", "true");
    const next = screen.getByRole("button", { name: "Next month" });
    expect(next).toHaveAttribute("aria-disabled", "true");
    const previous = screen.getByRole("button", { name: "Previous month" });
    await userEvent.click(previous);
    expect(month()).toHaveAccessibleName("December 2026");
    // It has reached the end under the pointer, and keeps the focus.
    expect(previous).toHaveAttribute("aria-disabled", "true");
    expect(previous).toHaveFocus();
  });

  it("says the month its buttons show", async () => {
    setup();
    await userEvent.click(screen.getByRole("button", { name: "Next month" }));
    expect(document.querySelector("[data-psi-calendar-status]")).toHaveTextContent("January 2027");
    await userEvent.tab();
    expect(document.querySelector("[data-psi-calendar-status]")).toHaveTextContent("");
  });

  it("speaks through the provider, with its words and formats", async () => {
    const onAnnounce = vi.fn();
    render(
      <PsiProvider
        announce={false}
        onAnnounce={onAnnounce}
        words={{ Calendar: { previousLabel: "Voriger Monat", nextLabel: "Nächster Monat" } }}
        formats={{ locale: "de", dates: { firstDayOfWeek: 0 } }}
      >
        <Calendar today={TODAY} />
      </PsiProvider>,
    );
    expect(screen.getAllByRole("columnheader")[0]).toHaveTextContent("So");
    await userEvent.click(screen.getByRole("button", { name: "Nächster Monat" }));
    expect(onAnnounce).toHaveBeenCalledWith("Januar 2027", { politeness: "polite" });
    expect(document.querySelector("[data-psi-calendar-status]")).toBeNull();
  });

  it("marks a day the app worked out, in its name and in a line below", () => {
    setup({ marks: [{ date: "2026-12-28", label: "Settlement date" }] });
    expect(day("2026-12-28").getAttribute("aria-label")).toMatch(/28 December 2026, Settlement date$/);
    const note = screen.getByText(/^Settlement date/);
    expect(note).toHaveTextContent("Settlement date: 28 Dec 2026");
    expect(month()).toHaveAccessibleDescription("Settlement date: 28 Dec 2026");
    // Still there in another month.
    fireEvent.click(screen.getByRole("button", { name: "Next month" }));
    expect(screen.getByText(/^Settlement date/)).toBeInTheDocument();
  });

  it("never submits a form", async () => {
    const onSubmit = vi.fn((event: React.FormEvent) => event.preventDefault());
    render(<form onSubmit={onSubmit}><Calendar locale="en-GB" today={TODAY} /></form>);
    await userEvent.click(day("2026-12-10"));
    await userEvent.click(screen.getByRole("button", { name: "Next month" }));
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("ignores a date that is none, and says so once in development", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    setup({ value: "24/12/2026", min: "soon" });
    expect(document.querySelector('[aria-selected="true"]')).toBeNull();
    expect(error.mock.calls.map(([text]) => text)).toEqual([
      expect.stringContaining('"24/12/2026" is not a date'),
      expect.stringContaining('"soon" is not a date'),
    ]);
    error.mockRestore();
  });

  it("follows its value when the app changes it, and not when it stays", async () => {
    function App() {
      const [value, setValue] = useState<string | null>("2026-12-01");
      return (
        <>
          <Calendar locale="en-GB" today={TODAY} value={value} onValueChange={setValue} />
          <button onClick={() => setValue("2030-05-05")}>Jump</button>
        </>
      );
    }
    render(<App />);
    await userEvent.click(screen.getByRole("button", { name: "Next month" }));
    expect(month()).toHaveAccessibleName("January 2027");
    await userEvent.click(screen.getByText("Jump"));
    expect(month()).toHaveAccessibleName("May 2030");
  });

  it("survives limits the wrong way round, with every day switched off, and says so (D203 review)", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    setup({ min: "2027-01-10", max: "2026-11-01" });
    expect(month()).toHaveAccessibleName("January 2027");
    expect(document.querySelectorAll("[data-date]:not([aria-disabled])")).toHaveLength(0);
    expect(screen.getByRole("button", { name: "Next month" })).toHaveAttribute("aria-disabled", "true");
    expect(error).toHaveBeenCalledWith(expect.stringContaining('min "2027-01-10" is after max "2026-11-01"'));
    error.mockRestore();
  });

  it("leaves out a mark without a date it can show, and says so", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    setup({ marks: [{ date: "", label: "None yet" }, { date: "2026-12-29T00:00:00Z", label: "A moment" }, { date: "2026-12-29", label: "Settlement date" }] });
    expect(document.querySelectorAll("[data-marked]")).toHaveLength(1);
    expect(screen.queryByText(/None yet|A moment/)).toBeNull();
    expect(error).toHaveBeenCalledTimes(1);
    error.mockRestore();
  });

  it("goes to the reader's own day in a page made earlier", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-11-20T12:00:00Z"));
    const root = document.createElement("div");
    root.innerHTML = renderToString(<Calendar locale="en-GB" />);
    document.body.append(root);
    expect(root.querySelector("[aria-current]")).toHaveAttribute("data-date", "2026-11-20");
    vi.setSystemTime(new Date("2026-11-24T12:00:00Z"));
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    let view!: ReturnType<typeof hydrateRoot>;
    await act(async () => {
      view = hydrateRoot(root, <Calendar locale="en-GB" />, { onRecoverableError: () => {} });
    });
    expect(Array.from(root.querySelectorAll<HTMLElement>("[aria-current], [data-date][tabindex='0']"), (el) => el.dataset.date)).toEqual(["2026-11-24"]);
    act(() => view.unmount());
    root.remove();
    error.mockRestore();
    vi.useRealTimers();
  });

  it("renders on a server", () => {
    expect(renderToString(<Calendar locale="en-GB" today={TODAY} />)).toContain("December 2026");
    expect(renderToString(<Calendar locale="en-GB" />)).toContain('aria-current="date"');
  });
});
