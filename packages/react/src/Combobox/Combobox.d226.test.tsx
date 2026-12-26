import { useState } from "react";
import type { ComponentProps, ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Field } from "../Field/Field.js";
import { Combobox } from "./Combobox.js";
import type { ComboboxOption, ComboboxSingleProps } from "./Combobox.js";

const cities: ComboboxOption[] = [
  { value: "ams", label: "Amsterdam", description: "Netherlands" },
  { value: "ber", label: "Berlin" },
  { value: "zrh", label: "Zürich", disabled: true },
];
const input = () => screen.getByRole<HTMLInputElement>("combobox");
const isOpen = () => document.querySelector("[data-psi-combobox-popup]")!.hasAttribute("data-open");
const highlighted = () => document.querySelector("[data-highlighted]");
const submitted = () => new FormData(screen.getByTestId<HTMLFormElement>("form")).get("city");

/** Holds the value, and logs what it is told in the order it comes. */
function setup(props: Partial<ComboboxSingleProps> = {}, clearsByItself = false) {
  const log: string[] = [];
  let set: (value: string | null) => void = () => {};
  function App({ more }: { more: object }) {
    const [value, setValue] = useState<string | null>("ams");
    set = setValue;
    return (
      <form data-testid="form">
        <Combobox
          aria-label="City"
          name="city"
          options={cities}
          value={value}
          onValueChange={(next) => {
            log.push(`value ${next}`);
            setValue(next);
          }}
          onInputChange={(text, reason) => {
            log.push(`${reason} "${text}"`);
            if (clearsByItself && reason === "typed") setValue(null);
          }}
          {...props}
          {...more}
        />
        <button type="reset">Reset</button>
      </form>
    );
  }
  const { rerender } = render(<App more={{}} />);
  return {
    log,
    user: userEvent.setup(),
    set: (value: string | null) => act(() => set(value)),
    update: (more: object) => rerender(<App more={more} />),
  };
}

describe("Combobox: an app that empties the value while the text is edited (D226)", () => {
  it("keeps the text under the typing, and says nothing of its own", async () => {
    const { user, log } = setup({}, true);
    await user.type(input(), "xy");
    expect(input()).toHaveValue("Amsterdamxy");
    expect(log).toEqual(['typed "Amsterdamx"', 'typed "Amsterdamxy"']);
  });

  it("also when it does so later", async () => {
    const { user, set } = setup();
    await user.type(input(), "x");
    set(null);
    expect(input()).toHaveValue("Amsterdamx");
  });

  it("another value still replaces the text", async () => {
    const { user, set } = setup();
    await user.type(input(), "x");
    set("ber");
    expect(input()).toHaveValue("Berlin");
  });

  it("and so does an empty one once the edit is over", async () => {
    const { user, set } = setup();
    await user.type(input(), "x{Escape}");
    set(null);
    expect(input()).toHaveValue("");
    set("ams");
    await user.type(input(), "x{Backspace}");
    // The label again, so there is no edit.
    set(null);
    expect(input()).toHaveValue("");
  });
});

describe("Combobox: clearOnEdit (D226)", () => {
  it("comes back in an app that answers late", async () => {
    vi.useFakeTimers();
    try {
      const calls: (string | null)[] = [];
      function Late() {
        const [value, setValue] = useState<string | null>("ams");
        return (
          <Combobox
            aria-label="City" options={cities} value={value} clearOnEdit
            onValueChange={(next) => {
              calls.push(next);
              setTimeout(() => setValue(next), 30);
            }}
          />
        );
      }
      render(<Late />);
      act(() => input().focus());
      fireEvent.change(input(), { target: { value: "Amst" } });
      fireEvent.keyDown(input(), { key: "Escape" });
      fireEvent.keyDown(input(), { key: "Escape" });
      act(() => vi.advanceTimersByTime(100));
      expect(calls).toEqual([null, "ams"]);
      expect(input()).toHaveValue("Amsterdam");
    } finally {
      vi.useRealTimers();
    }
  });

  it("the value is back before the app's `onBlur`", async () => {
    const order: string[] = [];
    const { user } = setup({ clearOnEdit: true, onValueChange: (next) => order.push(String(next)), onBlur: () => order.push("blur") });
    await user.type(input(), "x");
    await user.tab();
    expect(order).toEqual(["null", "ams", "blur"]);
  });

  it("drops the value at the first edit, once", async () => {
    const { user, log } = setup({ clearOnEdit: true });
    expect(submitted()).toBe("ams");
    await user.type(input(), "xy");
    expect(input()).toHaveValue("Amsterdamxy");
    expect(log).toEqual(['typed "Amsterdamx"', "value null", 'typed "Amsterdamxy"']);
    expect(submitted()).toBe("");
  });

  it.each<[string, (user: ReturnType<typeof userEvent.setup>) => Promise<void>, Partial<ComboboxSingleProps>]>([
    ["Escape", (user) => user.keyboard("{Escape}"), {}],
    ["Enter with nothing highlighted", (user) => user.keyboard("{Enter}"), { autoHighlight: false }],
    ["leaving", (user) => user.tab(), {}],
  ])("%s brings back the label and the value", async (_, leave, props) => {
    const { user, log } = setup({ clearOnEdit: true, ...props });
    await user.type(input(), "x");
    log.length = 0;
    await leave(user);
    expect(input()).toHaveValue("Amsterdam");
    expect(log).toEqual(["value ams", 'reverted "Amsterdam"']);
    expect(submitted()).toBe("ams");
    // The edit is over: the next one starts anew.
    await user.type(input(), "x");
    expect(log.slice(2)).toEqual(['typed "Amsterdamx"', "value null"]);
  });

  it("brings the value back when the label was typed again, letter by letter", async () => {
    const { user, log } = setup({ clearOnEdit: true });
    await user.type(input(), "x{Backspace}");
    expect(submitted()).toBe("");
    await user.tab();
    expect(log.at(-1)).toBe("value ams");
    expect(submitted()).toBe("ams");
  });

  it("emptied text that is left stays empty; Escape brings back both", async () => {
    const { user, log } = setup({ clearOnEdit: true });
    await user.clear(input());
    await user.keyboard("{Escape}");
    expect(input()).toHaveValue("Amsterdam");
    expect(submitted()).toBe("ams");
    await user.clear(input());
    await user.tab();
    expect(input()).toHaveValue("");
    expect(submitted()).toBe("");
    expect(log.filter((line) => line === "value null")).toHaveLength(2);
    // Forgotten: a later edit has nothing to go back to.
    await user.type(input(), "x{Escape}");
    expect(input()).toHaveValue("");
    expect(submitted()).toBe("");
  });

  it("a pick after it is one report, and nothing comes back later", async () => {
    const { user, log } = setup({ clearOnEdit: true });
    await user.clear(input());
    await user.type(input(), "ber{Enter}");
    expect(log.at(-2)).toBe("value ber");
    await user.tab();
    expect(submitted()).toBe("ber");
    expect(input()).toHaveValue("Berlin");
  });

  it("turning the field off brings the value back", async () => {
    const { user, update, log } = setup({ clearOnEdit: true });
    await user.type(input(), "x");
    update({ readOnly: true });
    expect(input()).toHaveValue("Amsterdam");
    expect(log.slice(-2)).toEqual(["value ams", 'reverted "Amsterdam"']);
  });

  it("a value from the app in the meantime wins", async () => {
    const { user, set } = setup({ clearOnEdit: true });
    await user.type(input(), "x");
    set("ber");
    expect(input()).toHaveValue("Berlin");
    await user.tab();
    expect(submitted()).toBe("ber");
  });

  it("works without a value of the app's, and a reset ends the edit", async () => {
    const onValueChange = vi.fn();
    render(
      <form data-testid="form">
        <Combobox aria-label="City" name="city" options={cities} defaultValue="ams" clearOnEdit onValueChange={onValueChange} />
      </form>,
    );
    await userEvent.type(input(), "x");
    expect(submitted()).toBe("");
    await act(async () => {
      screen.getByTestId<HTMLFormElement>("form").reset();
      await new Promise((done) => setTimeout(done, 5));
    });
    expect(input()).toHaveValue("Amsterdam");
    expect(onValueChange.mock.calls).toEqual([[null], ["ams"]]);
    await userEvent.tab();
    expect(onValueChange).toHaveBeenCalledTimes(2);
  });

  it("a required field is not satisfied by a value the text no longer shows", async () => {
    const { user } = setup({ clearOnEdit: true, required: true });
    expect(input().validity.valid).toBe(true);
    await user.type(input(), "x");
    expect(input().validity.valid).toBe(false);
    await user.keyboard("{Escape}");
    expect(input().validity.valid).toBe(true);
  });
});

describe("Combobox: onAnnounce says which line it is (D226)", () => {
  it("results, no match, loading and no options", async () => {
    const onAnnounce = vi.fn();
    const ui = (props: object) => <Combobox aria-label="City" announce={false} options={cities} onAnnounce={onAnnounce} {...props} />;
    const { rerender } = render(ui({}));
    await userEvent.type(input(), "ber");
    await userEvent.type(input(), "x");
    rerender(ui({ options: [], loading: true }));
    await userEvent.clear(input());
    rerender(ui({ options: [] }));
    expect(onAnnounce.mock.calls).toEqual([
      ["1 result", "results"],
      ["No matches", "no-match"],
      ["Loading…", "loading"],
      ["No options", "no-options"],
    ]);
  });
});

describe("Combobox: openOnPress (D226)", () => {
  const show = (props: Partial<ComponentProps<typeof Combobox>> = {}, around: (box: ReactNode) => ReactNode = (box) => box) =>
    render(around(<Combobox {...({ "aria-label": "City", options: cities, openOnPress: true, ...props } as ComponentProps<typeof Combobox>)} />));

  it("a press on the text opens the whole list on the picked option, and the next one leaves it open", async () => {
    show({ defaultValue: "ber" });
    await userEvent.click(input());
    expect(isOpen()).toBe(true);
    expect(screen.getAllByRole("option", { hidden: true })).toHaveLength(3);
    expect(highlighted()).toHaveTextContent("Berlin");
    await userEvent.click(input());
    expect(isOpen()).toBe(true);
  });

  it("not without it, nor when off", async () => {
    show({ openOnPress: false });
    await userEvent.click(input());
    expect(isOpen()).toBe(false);
  });

  it.each(["disabled", "readOnly"])("not while %s", async (off) => {
    show({ [off]: true });
    await userEvent.click(input());
    expect(isOpen()).toBe(false);
  });

  it("not from the label, whose press only brings the focus", async () => {
    show({ "aria-label": undefined }, (box) => <Field label="City">{box}</Field>);
    await userEvent.click(screen.getByText("City"));
    expect(input()).toHaveFocus();
    expect(isOpen()).toBe(false);
  });

  it("a tag's button removes, the clear button clears, and the chevron still closes", async () => {
    show({ multiple: true, defaultValue: ["ams"] });
    await userEvent.click(screen.getByRole("button", { name: "Remove Amsterdam" }));
    expect(isOpen()).toBe(false);
    const chevron = document.querySelector<HTMLElement>("[data-psi-combobox-toggle]")!;
    await userEvent.click(chevron);
    expect(isOpen()).toBe(true);
    await userEvent.click(chevron);
    expect(isOpen()).toBe(false);
  });

  it("asks the app that holds `open`", async () => {
    const onOpenChange = vi.fn();
    show({ open: false, onOpenChange });
    await userEvent.click(input());
    expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(true);
    expect(isOpen()).toBe(false);
  });
});

describe("Combobox: renderOption (D226)", () => {
  it("draws in place of the words, and the words stay the name, the filter and the text", async () => {
    render(
      <Combobox
        aria-label="City"
        options={cities}
        renderOption={(option, state) => <b data-testid={option.value}>{`${option.value.toUpperCase()} ${JSON.stringify(state)}`}</b>}
      />,
    );
    await userEvent.type(input(), "am");
    const option = screen.getByRole("option");
    expect(option).toHaveAccessibleName("Amsterdam Netherlands");
    expect(screen.getByTestId("ams")).toHaveTextContent('AMS {"selected":false,"highlighted":true,"disabled":false}');
    await userEvent.keyboard("{Enter}");
    expect(input()).toHaveValue("Amsterdam");
    await userEvent.keyboard("{ArrowDown}");
    expect(screen.getByTestId("ams")).toHaveTextContent('"selected":true');
    expect(screen.getByTestId("zrh")).toHaveTextContent('"disabled":true');
  });

  it("an option it draws nothing for keeps Psi's own look, and a name from its content", async () => {
    render(<Combobox aria-label="City" options={cities} renderOption={(option) => (option.value === "ber" ? <i>B</i> : null)} />);
    await userEvent.click(input());
    await userEvent.keyboard("{ArrowDown}");
    const [ams, ber] = screen.getAllByRole("option");
    expect(ams).not.toHaveAttribute("aria-label");
    expect(ams).toHaveAccessibleName(/^Amsterdam ?Netherlands$/); // jsdom drops the space
    expect(ber).toHaveTextContent("B");
    expect(ber).toHaveAccessibleName("Berlin");
  });

  it("a press on what is drawn picks the option", async () => {
    const onValueChange = vi.fn();
    render(<Combobox aria-label="City" options={cities} onValueChange={onValueChange} renderOption={(option) => <i>{option.value}</i>} />);
    await userEvent.click(input());
    await userEvent.keyboard("{ArrowDown}");
    await userEvent.click(screen.getByText("ber"));
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith("ber");
  });
});
