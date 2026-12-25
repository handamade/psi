import { describe, expect, it, vi } from "vitest";
import { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Combobox } from "./Combobox.js";
import type { ComboboxMultipleProps, ComboboxSingleProps } from "./Combobox.js";

const cities = [
  { value: "ams", label: "Amsterdam" },
  { value: "ber", label: "Berlin" },
  { value: "zrh", label: "Zürich" },
];

const input = () => screen.getByRole<HTMLInputElement>("combobox");
const chevron = () => document.querySelector<HTMLButtonElement>("[data-psi-combobox-toggle]")!;
const clear = () => document.querySelector("[data-psi-combobox-clear]");
const removeButtons = () => document.querySelectorAll("[data-psi-tag-dismiss]");
const isOpen = () => document.querySelector("[data-psi-combobox-popup]")!.hasAttribute("data-open");

function single(props: Partial<ComboboxSingleProps> = {}) {
  const calls = { onValueChange: vi.fn(), onInputChange: vi.fn(), onOpenChange: vi.fn() };
  const ui = (more: Partial<ComboboxSingleProps> = {}) => (
    <form data-testid="form" onSubmit={(event) => event.preventDefault()}>
      <Combobox aria-label="City" name="city" options={cities} defaultValue="ber" clearable {...calls} {...props} {...more} />
      <button>Save</button>
    </form>
  );
  const { rerender } = render(ui());
  return { ...calls, user: userEvent.setup(), update: (more: Partial<ComboboxSingleProps>) => rerender(ui(more)) };
}

function several(props: Partial<ComboboxMultipleProps> = {}) {
  const calls = { onValueChange: vi.fn(), onInputChange: vi.fn(), onOpenChange: vi.fn() };
  const ui = (more: Partial<ComboboxMultipleProps> = {}) => (
    <form data-testid="form" onSubmit={(event) => event.preventDefault()}>
      <Combobox aria-label="Cities" name="city" multiple options={cities} defaultValue={["ams", "ber"]} clearable {...calls} {...props} {...more} />
    </form>
  );
  const { rerender } = render(ui());
  return { ...calls, user: userEvent.setup(), update: (more: Partial<ComboboxMultipleProps>) => rerender(ui(more)) };
}

const submitted = () => new FormData(screen.getByTestId<HTMLFormElement>("form")).getAll("city");

describe.each([
  ["single", single, ["ber"]],
  ["multiple", several, ["ams", "ber"]],
] as const)("Combobox: readOnly, %s", (_, setup, value) => {
  it("opens no list, by key, press or typing", async () => {
    const { user, onOpenChange } = setup({ readOnly: true });
    await user.click(input());
    expect(input()).toHaveFocus();
    await user.keyboard("{ArrowDown}{ArrowUp}{Alt>}{ArrowDown}{/Alt}x");
    await user.click(chevron());
    expect(isOpen()).toBe(false);
    expect(input()).toHaveAttribute("aria-expanded", "false");
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it("turns the chevron off and has no clear button and no remove buttons", () => {
    const { update } = setup();
    expect(clear()).not.toBeNull();
    update({ readOnly: true });
    expect(input()).toHaveAttribute("readonly");
    expect(chevron()).toBeDisabled();
    expect(clear()).toBeNull();
    expect(removeButtons()).toHaveLength(0);
  });

  it("keeps the value through every key and on leaving, and submits it", async () => {
    const { user, onValueChange, onInputChange } = setup({ readOnly: true });
    await user.click(input());
    await user.keyboard("{Backspace}{Delete}{Escape}{ArrowDown}{Enter}");
    await user.tab();
    expect(onValueChange).not.toHaveBeenCalled();
    expect(onInputChange).not.toHaveBeenCalled();
    expect(submitted()).toEqual(value);
  });

  it("closes an open list, says so once, and stays closed afterwards", async () => {
    const { user, update, onOpenChange } = setup();
    await user.click(input());
    await user.keyboard("{ArrowDown}");
    expect(isOpen()).toBe(true);
    onOpenChange.mockClear();
    update({ readOnly: true });
    expect(isOpen()).toBe(false);
    expect(onOpenChange.mock.calls).toEqual([[false]]);
    // A press that lands while the list fades out picks nothing.
    fireEvent.click(document.querySelector('[role="option"]')!);
    expect(submitted()).toEqual(value);
    update({ readOnly: false });
    expect(isOpen()).toBe(false);
  });

  it("shows no list for a caller that holds `open`", () => {
    setup({ readOnly: true, open: true });
    expect(isOpen()).toBe(false);
  });
});

describe("Combobox: readOnly", () => {
  it("can be focused by Tab, and its text selected", async () => {
    const { user } = single({ readOnly: true });
    await user.tab();
    expect(input()).toHaveFocus();
    input().select();
    expect(input().value.slice(input().selectionStart!, input().selectionEnd!)).toBe("Berlin");
  });

  it("leaves a press on a Tag to the browser, so that its text can be selected", () => {
    const { update } = several();
    const tag = document.querySelector("[data-psi-tag]")!;
    // fireEvent returns false when the default was prevented.
    expect(fireEvent.mouseDown(tag)).toBe(false);
    update({ readOnly: true });
    expect(fireEvent.mouseDown(tag)).toBe(true);
  });

  it("cancels an unfinished edit, also an emptied text: the value stands", async () => {
    const { user, update, onValueChange } = single();
    await user.clear(input());
    update({ readOnly: true });
    expect(input()).toHaveValue("Berlin");
    await user.tab();
    expect(onValueChange).not.toHaveBeenCalled();
    expect(submitted()).toEqual(["ber"]);
  });

  it("lets Enter submit the form and Escape reach a parent", async () => {
    const onSubmit = vi.fn((event: React.FormEvent) => event.preventDefault());
    const onKeyDown = vi.fn();
    render(
      <form onSubmit={onSubmit} onKeyDown={(event) => onKeyDown(event.key, event.defaultPrevented)}>
        {/* The caller's text is not the label, which reads as an edit. */}
        <Combobox aria-label="City" options={cities} defaultValue="ber" inputValue="Berl" readOnly />
        <button>Save</button>
      </form>,
    );
    await userEvent.click(input());
    await userEvent.keyboard("{Escape}{Enter}");
    expect(onKeyDown.mock.calls).toEqual([["Escape", false], ["Enter", false]]);
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it("follows a value set from outside", () => {
    const { update } = single({ readOnly: true, defaultValue: undefined, value: "ber" });
    update({ value: "zrh" });
    expect(input()).toHaveValue("Zürich");
    expect(submitted()).toEqual(["zrh"]);
  });

  it("can start with the pick that made it so", async () => {
    const onOpenChange = vi.fn();
    function Once() {
      const [city, setCity] = useState<string | null>(null);
      return <Combobox aria-label="City" options={cities} value={city} onValueChange={setCity} onOpenChange={onOpenChange} readOnly={city !== null} />;
    }
    render(<Once />);
    await userEvent.click(input());
    await userEvent.keyboard("zür{Enter}");
    expect(input()).toHaveValue("Zürich");
    expect(input()).toHaveAttribute("readonly");
    expect(onOpenChange.mock.calls).toEqual([[true], [false]]);
  });
});
