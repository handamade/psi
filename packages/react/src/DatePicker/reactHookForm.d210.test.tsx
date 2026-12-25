import { Controller, useForm } from "react-hook-form";
import type { UseFormReturn } from "react-hook-form";
import { describe, expect, it } from "vitest";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NumberInput } from "../NumberInput/NumberInput.js";
import { DatePicker } from "./DatePicker.js";
import { DateRangePicker } from "./DateRangePicker.js";
import type { DateRange } from "./DateRangePicker.js";

/** The bindings of the Forms guide. */
interface Values {
  share: string | null;
  date: string | null;
  period: DateRange;
}

let form: UseFormReturn<Values>;
function App({ initial }: { initial: Values }) {
  form = useForm<Values>({ defaultValues: initial });
  return (
    <form>
      <Controller
        name="share"
        control={form.control}
        render={({ field }) => (
          <NumberInput
            aria-label="Share"
            locale="en"
            ref={field.ref}
            name={field.name}
            value={field.value}
            onBlur={field.onBlur}
            onValueChange={(value, problem) => field.onChange(problem === "unreadable" ? "" : value)}
          />
        )}
      />
      <Controller
        name="date"
        control={form.control}
        render={({ field }) => (
          <DatePicker
            aria-label="Date"
            locale="en-GB"
            ref={field.ref}
            name={field.name}
            value={field.value}
            onBlur={field.onBlur}
            onValueChange={(value, problem) => field.onChange(problem === "unreadable" ? "" : value)}
          />
        )}
      />
      <Controller
        name="period"
        control={form.control}
        render={({ field }) => (
          <DateRangePicker
            aria-label="Period"
            locale="en-GB"
            value={field.value}
            onValueChange={(value, problem) =>
              field.onChange(problem === "unreadable" ? { start: value.start ?? "", end: value.end ?? "" } : value)
            }
          />
        )}
      />
    </form>
  );
}

const NONE: Values = { share: null, date: null, period: { start: null, end: null } };
const SOME: Values = { share: "5", date: "2026-12-24", period: { start: "2026-12-01", end: "2026-12-24" } };
const texts = () => ["Share", "Date", "Start date", "End date"].map((name) => screen.getByRole<HTMLInputElement>("textbox", { name }).value);
const mistype = async () => {
  const user = userEvent.setup();
  for (const [name, text] of [["Share", "1,5"], ["Date", "24/13/2026"], ["Start date", "x"], ["End date", "y"]] as const) {
    const field = screen.getByRole("textbox", { name });
    await user.clear(field);
    await user.type(field, text);
  }
  await user.tab();
  expect(texts()).toEqual(["1,5", "24/13/2026", "x", "y"]);
};
const EMPTY = ["", "", "", ""];

describe("bound with React Hook Form, unreadable text goes (D210)", () => {
  it.each([
    ["reset()", () => form.reset()],
    ["resetField()", () => (["share", "date", "period"] as const).forEach((name) => form.resetField(name))],
    [
      "setValue(name, null)",
      () => {
        form.setValue("share", null);
        form.setValue("date", null);
        form.setValue("period", { start: null, end: null });
      },
    ],
  ])("with %s", async (_, empty) => {
    render(<App initial={NONE} />);
    await mistype();
    act(empty);
    expect(texts()).toEqual(EMPTY);
    // And again.
    await mistype();
    act(empty);
    expect(texts()).toEqual(EMPTY);
  });

  it("with reset() to a form that had values", async () => {
    render(<App initial={SOME} />);
    await mistype();
    act(() => form.reset());
    expect(texts()).toEqual(["5", "24/12/2026", "01/12/2026", "24/12/2026"]);
  });

  it("and what can be read is stored as it is", async () => {
    render(<App initial={NONE} />);
    await userEvent.type(screen.getByRole("textbox", { name: "Date" }), "24/12/2026");
    expect(form.getValues("date")).toBe("2026-12-24");
    await userEvent.clear(screen.getByRole("textbox", { name: "Date" }));
    expect(form.getValues("date")).toBeNull();
  });
});
