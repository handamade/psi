import { describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import type { ComponentProps, ReactNode } from "react";
import userEvent from "@testing-library/user-event";
import { Combobox } from "./Combobox.js";
import type { ComboboxMultipleProps, ComboboxOption, ComboboxSingleProps } from "./Combobox.js";

const cities: ComboboxOption[] = [
  { value: "ams", label: "Amsterdam" },
  { value: "ber", label: "Berlin" },
  { value: "bru", label: "Brussels" },
  { value: "zrh", label: "Zürich" },
];

const input = () => screen.getByRole<HTMLInputElement>("combobox");
const isOpen = () => document.querySelector("[data-psi-combobox-popup]")!.hasAttribute("data-open");
const highlighted = () => document.querySelector("[data-highlighted] [data-psi-combobox-option-label]")?.textContent ?? null;
const chevron = () => document.querySelector<HTMLButtonElement>("[data-psi-combobox-toggle]")!;
const form = () => screen.getByTestId<HTMLFormElement>("form");
const submitted = () => new FormData(form()).getAll("city");

function setup(props: Partial<ComboboxSingleProps> | (Partial<ComboboxMultipleProps> & { multiple: true }) = {}, around?: (box: ReactNode) => ReactNode) {
  const calls = { onValueChange: vi.fn(), onInputChange: vi.fn(), onOpenChange: vi.fn() };
  const onSubmit = vi.fn((event: { preventDefault(): void }) => event.preventDefault());
  const ui = (more: object = {}) => {
    const box = <Combobox {...({ "aria-label": "City", name: "city", options: cities, ...calls, ...props, ...more } as ComponentProps<typeof Combobox>)} />;
    return around ? around(box) : <form data-testid="form" onSubmit={onSubmit}>{box}<button>Save</button></form>;
  };
  const { rerender } = render(ui());
  return { ...calls, onSubmit, user: userEvent.setup(), update: (more: object) => rerender(ui(more)) };
}

describe("Combobox: autoHighlight={false} (D211)", () => {
  it("highlights nothing on typing, and Enter gives the edit up without a submit", async () => {
    const { user, onSubmit, onValueChange } = setup({ autoHighlight: false, defaultValue: "ams" });
    await user.clear(input());
    await user.type(input(), "ber");
    expect(isOpen()).toBe(true);
    expect(highlighted()).toBeNull();
    expect(input()).not.toHaveAttribute("aria-activedescendant");
    await user.keyboard("{Enter}");
    expect(onSubmit).not.toHaveBeenCalled();
    expect(onValueChange).not.toHaveBeenCalled();
    expect(input()).toHaveValue("Amsterdam");
    expect(isOpen()).toBe(false);
    // Nothing is left to give up: now the form is submitted.
    await user.keyboard("{Enter}");
    expect(onSubmit).toHaveBeenCalledOnce();
  });

  it("the arrow keys highlight, Enter then picks, and the next letter clears the highlight", async () => {
    const { user, onValueChange } = setup({ autoHighlight: false });
    await user.type(input(), "b");
    await user.keyboard("{ArrowDown}");
    expect(highlighted()).toBe("Berlin");
    await user.keyboard("r");
    expect(highlighted()).toBeNull();
    await user.keyboard("{ArrowDown}{Enter}");
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith("bru");
  });

  it("a new list keeps the highlighted option where it still is, and highlights nothing in its place", async () => {
    const { user, update } = setup({ autoHighlight: false, filter: false });
    await user.click(input());
    await user.keyboard("{ArrowDown}{ArrowDown}");
    expect(highlighted()).toBe("Berlin");
    update({ options: [cities[3], cities[1]] });
    expect(highlighted()).toBe("Berlin");
    update({ options: [cities[0], cities[3]] });
    expect(highlighted()).toBeNull();
    // Nor does it come back by itself.
    update({ options: cities });
    expect(highlighted()).toBeNull();
  });

  it("with multiple, Enter on typed text does nothing and submits nothing", async () => {
    const { user, onSubmit, onValueChange } = setup({ multiple: true, autoHighlight: false });
    await user.type(input(), "ber{Enter}");
    expect(onSubmit).not.toHaveBeenCalled();
    expect(onValueChange).not.toHaveBeenCalled();
    expect(input()).toHaveValue("ber");
    expect(isOpen()).toBe(true);
  });

  it("with multiple, typing after a pick does not leave that option for Enter to take back", async () => {
    const { user, onValueChange } = setup({ multiple: true, autoHighlight: false });
    await user.type(input(), "b{ArrowDown}{Enter}");
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith(["ber"]);
    await user.type(input(), "b");
    expect(highlighted()).toBeNull();
    await user.keyboard("{Enter}");
    expect(onValueChange).toHaveBeenCalledOnce();
  });

  it("turned off while the list is open, drops the highlight that typing gave", async () => {
    const { user, update } = setup();
    await user.type(input(), "b");
    expect(highlighted()).toBe("Berlin");
    update({ autoHighlight: false });
    expect(highlighted()).toBeNull();
  });

  it("is on by default", async () => {
    const { user } = setup();
    await user.type(input(), "b");
    expect(highlighted()).toBe("Berlin");
  });
});

describe("Combobox: the reason given to onInputChange (D211)", () => {
  it("typed, picked and cleared", async () => {
    const { user, onInputChange } = setup({ clearable: true });
    await user.type(input(), "b");
    expect(onInputChange).toHaveBeenLastCalledWith("b", "typed");
    await user.keyboard("{Enter}");
    expect(onInputChange).toHaveBeenLastCalledWith("Berlin", "picked");
    await user.click(document.querySelector("[data-psi-combobox-clear]")!);
    expect(onInputChange).toHaveBeenLastCalledWith("", "cleared");
    expect(onInputChange).toHaveBeenCalledTimes(3);
  });

  it("an edit that empties the text is typed", async () => {
    const { user, onInputChange } = setup({ defaultValue: "ber" });
    await user.clear(input());
    await user.tab();
    expect(onInputChange.mock.calls).toEqual([["", "typed"]]);
  });

  it.each([
    ["Escape", (user: ReturnType<typeof userEvent.setup>) => user.keyboard("{Escape}")],
    ["leaving", (user: ReturnType<typeof userEvent.setup>) => user.tab()],
    ["Enter with nothing highlighted", (user: ReturnType<typeof userEvent.setup>) => user.keyboard("q{Enter}")],
  ])("reverted, by %s", async (_how, leave) => {
    const { user, onInputChange } = setup({ defaultValue: "ber" });
    await user.type(input(), "q");
    await leave(user);
    expect(onInputChange).toHaveBeenLastCalledWith("Berlin", "reverted");
  });

  it("reverted, by turning it off", async () => {
    const { user, onInputChange, update } = setup({ defaultValue: "ber" });
    await user.type(input(), "q");
    update({ disabled: true });
    expect(onInputChange).toHaveBeenLastCalledWith("Berlin", "reverted");
  });

  it("a new value that comes with disabled is set, and reported once", () => {
    const { onInputChange, update } = setup({ value: "ams" });
    update({ value: "ber", disabled: true });
    expect(onInputChange.mock.calls).toEqual([["Berlin", "set"]]);
    expect(input()).toHaveValue("Berlin");
  });

  it("with multiple, a pick empties the text as picked, and Escape as cleared", async () => {
    const { user, onInputChange } = setup({ multiple: true });
    await user.type(input(), "b{Enter}");
    expect(onInputChange).toHaveBeenLastCalledWith("", "picked");
    await user.type(input(), "b{Escape}{Escape}");
    expect(onInputChange).toHaveBeenLastCalledWith("", "cleared");
  });

  it("set, when the value or its label changes from outside", () => {
    const { onInputChange, update } = setup({ value: null });
    update({ value: "ber" });
    expect(onInputChange).toHaveBeenLastCalledWith("Berlin", "set");
    update({ value: "x" });
    update({ value: "x", valueLabel: "Item X" });
    expect(onInputChange).toHaveBeenLastCalledWith("Item X", "set");
    update({ value: null });
    expect(onInputChange).toHaveBeenLastCalledWith("", "set");
  });
});

describe("Combobox: groups (D211)", () => {
  const grouped: ComboboxOption[] = [
    { value: "ber", label: "Berlin", group: "Europe" },
    { value: "osa", label: "Osaka", group: "Asia" },
    { value: "any", label: "Anywhere" },
    { value: "lis", label: "Lisbon", group: "Europe" },
    { value: "blr", label: "Bengaluru", group: "Asia", disabled: true },
  ];
  const drawn = () => screen.getAllByRole("option").map((o) => o.textContent);

  it("draws each group once, named by its heading, and options without one first", async () => {
    const { user } = setup({ options: grouped });
    await user.click(chevron());
    expect(drawn()).toEqual(["Anywhere", "Berlin", "Lisbon", "Osaka", "Bengaluru"]);
    const groups = within(screen.getByRole("listbox")).getAllByRole("group");
    expect(groups.map((g) => within(g).getAllByRole("option").length)).toEqual([2, 2]);
    expect(groups[0]).toHaveAccessibleName("Europe");
    expect(groups[1]).toHaveAccessibleName("Asia");
    expect(screen.getByRole("option", { name: "Anywhere" }).closest("[role=group]")).toBeNull();
  });

  it("the arrow keys follow the order drawn and pass the headings by", async () => {
    const { user, onValueChange } = setup({ options: grouped });
    await user.click(input());
    const seen: (string | null)[] = [];
    for (let i = 0; i < 6; i++) {
      await user.keyboard("{ArrowDown}");
      seen.push(highlighted());
      expect(document.getElementById(input().getAttribute("aria-activedescendant")!)).toHaveTextContent(highlighted()!);
    }
    expect(seen).toEqual(["Anywhere", "Berlin", "Lisbon", "Osaka", "Bengaluru", "Anywhere"]);
    await user.keyboard("{ArrowDown}{Enter}");
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith("ber");
  });

  it("Arrow Up on a closed list starts at the last option drawn", async () => {
    const { user } = setup({ options: [grouped[0], grouped[1], grouped[3]] });
    await user.click(input());
    await user.keyboard("{ArrowUp}");
    expect(highlighted()).toBe("Osaka");
  });

  it("a group goes with its last match, and the count is of options", async () => {
    const { user } = setup({ options: grouped });
    await user.type(input(), "lis");
    expect(screen.getAllByRole("group")).toHaveLength(1);
    expect(screen.queryByText("Asia")).toBeNull();
    expect(document.querySelector("[aria-live]")).toHaveTextContent("1 result");
  });

  it("the default filter does not read the group; a filter function gets it", async () => {
    const { user, update } = setup({ options: grouped });
    await user.type(input(), "asia");
    expect(screen.queryAllByRole("option")).toHaveLength(0);
    update({ filter: (option: ComboboxOption, text: string) => (option.group ?? "").toLowerCase().includes(text) });
    expect(drawn()).toEqual(["Osaka", "Bengaluru"]);
  });

  it("warns once of one value under two headings", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const options = [{ value: "ber", label: "Berlin", group: "Recent" }, { value: "ber", label: "Berlin", group: "All" }];
    const { update } = setup({ options });
    update({ options: [...options] });
    expect(warn.mock.calls.filter(([m]) => /"ber"/.test(String(m)))).toHaveLength(1);
    warn.mockRestore();
  });

  it("an empty group is none, and a list without groups is as it was", async () => {
    const { user } = setup({ options: cities.map((c) => ({ ...c, group: "" })) });
    await user.click(chevron());
    expect(screen.queryByRole("group")).toBeNull();
    expect(screen.getByRole("listbox").children).toHaveLength(4);
  });
});

describe("Combobox in a form (D211)", () => {
  const reset = () => act(async () => {
    form().reset();
    await new Promise((done) => setTimeout(done));
  });

  it("disabled, submits nothing, with one value or several; read-only still does", () => {
    const one = setup({ defaultValue: "ber" });
    expect(submitted()).toEqual(["ber"]);
    one.update({ disabled: true });
    expect(submitted()).toEqual([]);
    one.update({ readOnly: true });
    expect(submitted()).toEqual(["ber"]);
  });

  it("disabled with multiple, submits nothing", () => {
    const { update } = setup({ multiple: true, defaultValue: ["ams", "ber"] });
    expect(submitted()).toEqual(["ams", "ber"]);
    update({ disabled: true });
    expect(submitted()).toEqual([]);
  });

  it.each([
    ["one value", { defaultValue: "ber" }, ["ber"]],
    ["several", { multiple: true, defaultValue: ["ams", "ber"] }, ["ams", "ber"]],
  ] as const)("submits to the form it names, %s", (_what, props, expected) => {
    setup({ ...props, form: "far" } as unknown as ComboboxSingleProps, (box) => <><form id="far" data-testid="form" />{box}</>);
    expect(submitted()).toEqual(expected);
  });

  it("a reset brings the starting value and its label back, and says so once", async () => {
    const { user, onValueChange, onInputChange } = setup({ defaultValue: "ber" });
    await user.clear(input());
    await user.type(input(), "ams{Enter}");
    onValueChange.mockClear();
    await reset();
    expect(input()).toHaveValue("Berlin");
    expect(submitted()).toEqual(["ber"]);
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith("ber");
    expect(onInputChange).toHaveBeenLastCalledWith("Berlin", "set");
    await reset();
    expect(onValueChange).toHaveBeenCalledOnce();
  });

  it("a reset with no starting value empties it, with multiple too", async () => {
    const { user, onValueChange } = setup({ multiple: true });
    await user.type(input(), "ams{Enter}be");
    onValueChange.mockClear();
    await reset();
    expect(submitted()).toEqual([]);
    expect(input()).toHaveValue("");
    expect(isOpen()).toBe(false);
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith([]);
  });

  it("a reset keeps a controlled value, and drops an unfinished edit", async () => {
    const { onValueChange } = setup({ value: "ber" });
    fireEvent.change(input(), { target: { value: "Berx" } });
    await reset();
    expect(input()).toHaveValue("Berlin");
    expect(isOpen()).toBe(false);
    expect(onValueChange).not.toHaveBeenCalled();
  });
});
