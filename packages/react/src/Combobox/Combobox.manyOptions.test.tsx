import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Combobox } from "./Combobox.js";
import type { ComboboxOption } from "./Combobox.js";
import { letterWidths, widestOf } from "./widest.js";

/** D226, the part of 2026-12-27: `manyOptions` draws the options in view only. */

const many: ComboboxOption[] = Array.from({ length: 5000 }, (_, i) => ({ value: `v${i + 1}`, label: `Item ${i + 1}` }));
const input = () => screen.getByRole<HTMLInputElement>("combobox");
const listbox = () => document.querySelector<HTMLElement>("[role=listbox]")!;
const drawn = () => [...listbox().querySelectorAll<HTMLElement>("[role=option]")];
const named = () => {
  const id = input().getAttribute("aria-activedescendant");
  return id === null ? null : document.getElementById(id);
};
/** The room each gap says it holds, and the options, in px of one option each. */
const total = (height: number) =>
  [...listbox().children].reduce((sum, el) => sum + (el.getAttribute("role") === "option" ? height : Number.parseFloat((el as HTMLElement).style.blockSize)), 0);

afterEach(() => vi.restoreAllMocks());

describe("Combobox manyOptions (D226)", () => {
  it("draws a part of the list, and holds the room of the rest", () => {
    render(<Combobox manyOptions aria-label="Item" options={many} />);
    expect(drawn().length).toBeGreaterThan(10);
    expect(drawn().length).toBeLessThan(60);
    expect(total(36)).toBe(5000 * 36);
  });

  it("changes nothing without the prop", () => {
    render(<Combobox aria-label="Item" options={many.slice(0, 200)} />);
    expect(drawn()).toHaveLength(200);
    expect(listbox().children).toHaveLength(200);
    expect(drawn()[0]).not.toHaveAttribute("aria-setsize");
    expect(drawn()[0]).not.toHaveAttribute("aria-posinset");
    expect(document.querySelector("[data-psi-combobox-popup]")!.children).toHaveLength(1);
  });

  it("tells a screen reader each option's place in the whole list", async () => {
    render(<Combobox manyOptions aria-label="Item" options={many} defaultValue="v3000" />);
    await userEvent.type(input(), "{ArrowDown}");
    expect(named()).toHaveTextContent("Item 3000");
    expect(named()).toHaveAttribute("aria-setsize", "5000");
    expect(named()).toHaveAttribute("aria-posinset", "3000");
    expect(named()).toHaveAttribute("aria-selected", "true");
  });

  it("the highlighted option is in the page wherever the keys go", async () => {
    const user = userEvent.setup();
    render(<Combobox manyOptions aria-label="Item" options={many} />);
    await user.type(input(), "{ArrowDown}");
    expect(named()).toHaveTextContent(/^Item 1$/);
    await user.keyboard("{ArrowUp}");
    expect(named()).toHaveTextContent("Item 5000");
    await user.keyboard("{PageUp}");
    expect(named()).toHaveTextContent("Item 4990");
    await user.keyboard("{Enter}");
    expect(input()).toHaveValue("Item 4990");
  });

  it("filters the whole list, and counts what is left", async () => {
    render(<Combobox manyOptions aria-label="Item" options={many} />);
    await userEvent.type(input(), "499");
    // 499, 1499, 2499, 3499, 4499 and 4990 to 4999.
    expect(drawn()).toHaveLength(15);
    expect(named()).toHaveTextContent(/^Item 499$/);
    expect(drawn()[14]).toHaveAttribute("aria-setsize", "15");
    expect(document.querySelector("[aria-live]")).toHaveTextContent("15 results");
    expect(listbox().children).toHaveLength(15);
  });

  it("shows the no-match line, and the list again", async () => {
    const user = userEvent.setup();
    render(<Combobox manyOptions aria-label="Item" options={many} />);
    await user.type(input(), "x");
    expect(screen.getByText("No matches", { selector: "[data-psi-combobox-status]" })).toBeInTheDocument();
    expect(input()).toHaveAttribute("aria-expanded", "false");
    expect(named()).toBeNull();
    await user.keyboard("{Backspace}");
    expect(named()).toHaveTextContent(/^Item 1$/);
  });

  it("takes options that arrive later", () => {
    const { rerender } = render(<Combobox manyOptions loading aria-label="Item" options={[]} />);
    expect(listbox().children).toHaveLength(0);
    rerender(<Combobox manyOptions aria-label="Item" options={many} />);
    expect(drawn().length).toBeGreaterThan(10);
  });

  it("asks renderOption for the drawn options, and a few more for the width", async () => {
    const seen = new Set<string>();
    render(
      <Combobox manyOptions aria-label="Item" options={many} renderOption={(option) => { seen.add(option.value); return <b>{option.label}</b>; }} />,
    );
    await userEvent.type(input(), "{ArrowDown}");
    expect(seen.size).toBeLessThanOrEqual(drawn().length + 4);
    expect(screen.getAllByRole("option", { hidden: true })).toHaveLength(drawn().length);
  });

  it("draws every option when some are in groups, and says why in development", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const some = many.slice(0, 100).map((option, i) => (i < 50 ? option : { ...option, group: "Rest" }));
    const { rerender } = render(<Combobox manyOptions aria-label="Item" options={some} />);
    expect(drawn()).toHaveLength(100);
    expect(document.querySelectorAll("[data-psi-combobox-group]")).toHaveLength(1);
    rerender(<Combobox manyOptions aria-label="Item" options={[...some]} />);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0][0]).toMatch(/manyOptions.*group/);
  });

  it("gives options of different heights the higher one, and says so once in development", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const sheet = document.createElement("style");
    sheet.textContent = "[role=option] { height: 30px } [role=option]:has(b) { height: 50px }";
    document.head.append(sheet);
    const props = { manyOptions: true, "aria-label": "Item", options: many } as const;
    const { rerender, unmount } = render(<Combobox {...props} renderOption={(option) => (option.value === "v3" ? <b>{option.label}</b> : <i>{option.label}</i>)} />);
    expect(listbox()).toHaveAttribute("data-psi-combobox-even");
    expect(total(50)).toBe(5000 * 50);
    rerender(<Combobox {...props} renderOption={(option) => (option.value === "v4" ? <b>{option.label}</b> : <i>{option.label}</i>)} />);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0][0]).toMatch(/manyOptions.*renderOption.*height/);
    unmount();
    warn.mockClear();
    render(<Combobox {...props} renderOption={(option) => <i>{option.label}</i>} />);
    expect(listbox()).not.toHaveAttribute("data-psi-combobox-even");
    expect(warn).not.toHaveBeenCalled();
    sheet.remove();
  });

  it("gives every option two lines when one has a description", () => {
    render(<Combobox manyOptions aria-label="Item" options={many.map((option, i) => (i === 4000 ? { ...option, description: "Rare" } : option))} />);
    expect(total(52)).toBe(5000 * 52);
  });

  it("keeps the words that set its width out of reach", async () => {
    render(<Combobox manyOptions aria-label="Item" options={many} />);
    expect(document.querySelector("[data-psi-combobox-widest]")).toBeNull();
    await userEvent.type(input(), "{ArrowDown}");
    const widest = document.querySelector("[data-psi-combobox-widest]")!;
    expect(widest).toHaveAttribute("aria-hidden", "true");
    expect(widest).toHaveTextContent("");
    expect(widest.querySelectorAll("[data-text]").length).toBeGreaterThan(0);
  });
});

describe("widestOf", () => {
  const widthOf = letterWidths(document.body);
  const widest = (texts: string[], most: number) => widestOf(texts, (text) => text, widthOf, most);

  it("gives the widest ones, whatever their order", () => {
    expect(widest(["a", "bbbb", "cc", "ddddd", "", "eee"], 2).sort()).toEqual(["bbbb", "ddddd"]);
    expect(widest([], 2)).toEqual([]);
    expect(widest(["a", "b"], 5).sort()).toEqual(["a", "b"]);
  });

  it("goes by the width of the letters and not by their number", () => {
    expect(widestOf(["iiii", "mmm"], (text) => text, (letter) => (letter === "m" ? 3 : 1), 1)).toEqual(["mmm"]);
    expect(widest(["abcde", "東京都庁"], 1)).toEqual(["東京都庁"]);
  });
});
