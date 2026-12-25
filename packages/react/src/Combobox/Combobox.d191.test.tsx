import { StrictMode, useState } from "react";
import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Combobox } from "./Combobox.js";
import type { ComboboxOption } from "./types.js";

const page: ComboboxOption[] = [
  { value: "ams", label: "Amsterdam" },
  { value: "ber", label: "Berlin" },
];
const tags = () => [...document.querySelectorAll("[data-psi-tag]")].map((t) => t.textContent);
const chevron = () => screen.getByRole("button", { name: "Show options" });
const isOpen = () => chevron().hasAttribute("data-open");

describe("valueLabels (D191)", () => {
  it("names preset values the options do not hold, on the Tag and on its remove button", () => {
    render(<Combobox multiple aria-label="Cities" options={page} defaultValue={["osl", "rom"]} valueLabels={{ osl: "Oslo", rom: "Rome" }} />);
    expect(tags()).toEqual(["Oslo", "Rome"]);
    expect(screen.getByRole("button", { name: "Remove Oslo" })).toBeInTheDocument();
  });

  it("lets an option win, and shows the value when nothing names it", () => {
    render(<Combobox multiple aria-label="Cities" options={page} defaultValue={["ams", "xyz"]} valueLabels={{ ams: "Old name" }} />);
    expect(tags()).toEqual(["Amsterdam", "xyz"]);
  });

  it("keeps the option's label once the options stop holding the value, though the map is passed again", () => {
    const ui = (options: ComboboxOption[]) => (
      <Combobox multiple aria-label="Cities" filter={false} options={options} value={["ams"]} valueLabels={{ ams: "Old name" }} />
    );
    const { rerender } = render(ui(page));
    rerender(ui([]));
    expect(tags()).toEqual(["Amsterdam"]);
  });

  it("follows a label that arrives late or changes", () => {
    const ui = (valueLabels?: Record<string, string>) => (
      <Combobox multiple aria-label="Cities" options={page} value={["osl"]} valueLabels={valueLabels} />
    );
    const { rerender } = render(ui());
    expect(tags()).toEqual(["osl"]);
    rerender(ui({ osl: "Oslo" }));
    expect(tags()).toEqual(["Oslo"]);
    rerender(ui({ osl: "Christiania" }));
    expect(tags()).toEqual(["Christiania"]);
  });
});

describe.each([false, true])("disabled while open (D191, StrictMode %s)", (strict) => {
  const show = (ui: React.ReactElement) => (strict ? <StrictMode>{ui}</StrictMode> : ui);

  it("closes for good, says so once, and stays closed when enabled again", async () => {
    const onOpenChange = vi.fn();
    const ui = (disabled: boolean) => show(<Combobox aria-label="City" options={page} disabled={disabled} onOpenChange={onOpenChange} />);
    const { rerender } = render(ui(false));
    await userEvent.click(chevron());
    expect(isOpen()).toBe(true);
    onOpenChange.mockClear();
    rerender(ui(true));
    expect(onOpenChange.mock.calls).toEqual([[false]]);
    rerender(ui(false));
    expect(isOpen()).toBe(false);
    expect(onOpenChange).toHaveBeenCalledTimes(1);
    await userEvent.click(chevron());
    expect(isOpen()).toBe(true);
  });

  it("cancels an unfinished edit: the picked label comes back and the value stands", async () => {
    const onChange = vi.fn();
    const ui = (disabled: boolean) =>
      show(<Combobox aria-label="City" options={page} defaultValue="ams" disabled={disabled} onValueChange={onChange} />);
    const { rerender } = render(ui(false));
    const input = screen.getByRole("combobox");
    for (const typed of ["xy", ""]) {
      await userEvent.clear(input);
      if (typed) await userEvent.type(input, typed);
      expect(input).toHaveValue(typed);
      rerender(ui(true));
      expect(input).toHaveValue("Amsterdam");
      rerender(ui(false));
      expect(input).toHaveValue("Amsterdam");
    }
    expect(onChange).not.toHaveBeenCalled();
  });

  it("asks a caller that holds `open` to close it", async () => {
    function Held({ disabled }: { disabled: boolean }) {
      const [open, setOpen] = useState(false);
      return <Combobox aria-label="City" options={page} disabled={disabled} open={open} onOpenChange={setOpen} />;
    }
    const { rerender } = render(show(<Held disabled={false} />));
    await userEvent.click(chevron());
    expect(isOpen()).toBe(true);
    rerender(show(<Held disabled />));
    rerender(show(<Held disabled={false} />));
    expect(isOpen()).toBe(false);
  });

  it("says nothing when it was closed, or when the caller closes it in the same render", () => {
    const onOpenChange = vi.fn();
    const ui = (disabled: boolean, open?: boolean) =>
      show(<Combobox aria-label="City" options={page} disabled={disabled} open={open} onOpenChange={onOpenChange} />);
    const { rerender } = render(ui(false, false));
    rerender(ui(true, false));
    rerender(ui(false, true));
    rerender(ui(true, false));
    // Disabled from the start, or opened and disabled at once: it never showed.
    rerender(ui(true, true));
    expect(onOpenChange).not.toHaveBeenCalled();
  });
});
