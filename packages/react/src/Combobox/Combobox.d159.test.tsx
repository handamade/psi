import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Combobox } from "./Combobox.js";
import { firstArgs } from "../../test-helpers/firstArgs.js";
import type { ComboboxProps } from "./Combobox.js";

const cities = ["Amsterdam", "Berlin", "Bern", "Vienna"].map((label) => ({ value: label, label }));

const input = () => screen.getByRole<HTMLInputElement>("combobox");
const status = () => document.querySelector("[data-psi-combobox-status]");
const live = () => document.querySelector('[aria-live="polite"]');
const down = () => fireEvent.keyDown(input(), { key: "ArrowDown" });
const combobox = (props: Partial<ComboboxProps> = {}) => (
  <Combobox {...({ options: cities, "aria-label": "City", ...props } as ComboboxProps)} />
);

describe("D159 · the status line", () => {
  it("a read with options on screen has no line, no description and no speech until it ends", () => {
    const { rerender } = render(combobox({ filter: false }));
    down();
    expect(live()).toHaveTextContent("4 results");
    rerender(combobox({ filter: false, loading: true }));
    expect(status()).toBeNull();
    expect(input()).not.toHaveAttribute("aria-describedby");
    expect(document.querySelector("[role=listbox]")).toHaveAttribute("aria-busy", "true");
    expect(live()).toBeEmptyDOMElement();
    rerender(combobox({ filter: false }));
    expect(live()).toHaveTextContent("4 results");
  });

  it("loading with no option shows, describes and speaks the loading line", () => {
    render(combobox({ options: [], filter: false, loading: true }));
    down();
    expect(status()).toHaveTextContent("Loading…");
    expect(input()).toHaveAccessibleDescription("Loading…");
    expect(live()).toHaveTextContent("Loading…");
  });

  it("an empty list with nothing typed says No options, by key and by chevron", async () => {
    render(combobox({ options: [], value: "x", valueLabel: "Xanten" }));
    down();
    expect(status()).toHaveTextContent("No options");
    fireEvent.keyDown(input(), { key: "Escape" });
    await userEvent.click(screen.getByRole("button", { name: "Show options" }));
    expect(input()).toHaveValue("Xanten");
    expect(status()).toHaveTextContent("No options");
    expect(live()).toHaveTextContent("No options");
  });

  it.each([false, true])("typed text says No matches, blank text No options (multiple: %s)", async (multiple) => {
    render(combobox({ options: [], multiple } as Partial<ComboboxProps>));
    await userEvent.type(input(), "q");
    expect(status()).toHaveTextContent("No matches");
    await userEvent.clear(input());
    expect(status()).toHaveTextContent("No options");
    await userEvent.type(input(), " ");
    expect(status()).toHaveTextContent("No options");
  });

  it("emptyMessage alone covers both lines; noOptionsMessage covers its own", async () => {
    const { rerender } = render(combobox({ options: [], emptyMessage: "Keine Treffer" }));
    down();
    expect(status()).toHaveTextContent("Keine Treffer");
    rerender(combobox({ options: [], emptyMessage: "Keine Treffer", noOptionsMessage: "Keine Einträge" }));
    expect(status()).toHaveTextContent("Keine Einträge");
    await userEvent.type(input(), "q");
    expect(status()).toHaveTextContent("Keine Treffer");
  });

  it("an explicit null emptyMessage stays silent, for both lines", async () => {
    const onAnnounce = vi.fn();
    render(combobox({ options: [], emptyMessage: null, onAnnounce }));
    down();
    expect(status()).toBeEmptyDOMElement();
    await userEvent.type(input(), "q");
    expect(status()).toBeEmptyDOMElement();
    expect(onAnnounce).not.toHaveBeenCalled();
  });

  it("multi-select with nothing typed says No options, by key and by chevron", async () => {
    render(combobox({ options: [], multiple: true } as Partial<ComboboxProps>));
    down();
    expect(status()).toHaveTextContent("No options");
    fireEvent.keyDown(input(), { key: "Escape" });
    await userEvent.click(screen.getByRole("button", { name: "Show options" }));
    expect(status()).toHaveTextContent("No options");
    expect(live()).toHaveTextContent("No options");
  });
});

describe("D159 · onAnnounce", () => {
  it("hands over each count under announce={false}, and nothing when a keystroke leaves it alone", async () => {
    const onAnnounce = vi.fn();
    render(combobox({ announce: false, onAnnounce: firstArgs(1, onAnnounce) }));
    expect(onAnnounce).not.toHaveBeenCalled();
    await userEvent.type(input(), "ber");
    // "b" 2 (Berlin, Bern), "be" 2, "ber" 2.
    expect(onAnnounce.mock.calls).toEqual([["2 results"]]);
    await userEvent.type(input(), "l");
    await userEvent.type(input(), "q");
    expect(onAnnounce.mock.calls).toEqual([["2 results"], ["1 result"], ["No matches"]]);
    expect(live()).toBeNull();
    await userEvent.keyboard("{Escape}");
    expect(onAnnounce).toHaveBeenCalledTimes(3);
  });

  it("speaks the same count again after a read, and after the list reopens", () => {
    const onAnnounce = vi.fn();
    const said = firstArgs(1, onAnnounce);
    const { rerender } = render(combobox({ filter: false, onAnnounce: said }));
    down();
    rerender(combobox({ filter: false, onAnnounce: said, loading: true }));
    expect(onAnnounce).toHaveBeenCalledTimes(1);
    rerender(combobox({ filter: false, onAnnounce: said }));
    expect(onAnnounce).toHaveBeenCalledTimes(2);
    fireEvent.keyDown(input(), { key: "Escape" });
    down();
    expect(onAnnounce.mock.calls).toEqual([["4 results"], ["4 results"], ["4 results"]]);
  });

  it("a new callback or a new message element on a render is not a new line", () => {
    const first = vi.fn();
    const second = vi.fn();
    const { rerender } = render(combobox({ options: [], noOptionsMessage: <b>None</b>, onAnnounce: first }));
    down();
    rerender(combobox({ options: [], noOptionsMessage: <b>None</b>, onAnnounce: second }));
    expect(first).toHaveBeenCalledOnce();
    expect(first.mock.calls[0]?.[0]).toEqual(<b>None</b>);
    expect(second).not.toHaveBeenCalled();
    rerender(combobox({ options: [], loading: true, onAnnounce: firstArgs(1, second) }));
    expect(second).toHaveBeenCalledExactlyOnceWith("Loading…");
  });

  it("hands over the default No options line", () => {
    const onAnnounce = vi.fn();
    render(combobox({ options: [], onAnnounce: firstArgs(1, onAnnounce) }));
    down();
    expect(onAnnounce).toHaveBeenCalledExactlyOnceWith("No options");
  });
});
