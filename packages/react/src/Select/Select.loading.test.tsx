import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent, act, cleanup } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { StrictMode, createRef } from "react";
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Select } from "./Select.js";
import type { SelectProps } from "./Select.js";
import { Field } from "../Field/Field.js";

const choose = <option value="">Choose…</option>;
const chooseDisabled = <option value="" disabled>Choose…</option>;
const all = <option value="">All</option>;
const ab = (
  <>
    <option value="a">A</option>
    <option value="b">B</option>
  </>
);

const select = () => document.querySelector("select")!;
const row = () => document.querySelector<HTMLOptionElement>("option[data-psi-select-loading]");
const region = () => document.querySelector("[data-psi-select-status]");
const shown = () => select().selectedOptions[0]?.textContent;
const submitted = () => new FormData(document.querySelector("form")!).get("x");

/** Renders the steps one after another in one form, in StrictMode or not. */
function stepper(strict: boolean) {
  const onChange = vi.fn();
  const ui = (props: SelectProps, children: ReactNode) => {
    const form = (
      <form>
        <Select name="x" aria-label="Plan" onChange={onChange} {...props}>{children}</Select>
      </form>
    );
    return strict ? <StrictMode>{form}</StrictMode> : form;
  };
  let view: ReturnType<typeof render> | undefined;
  return {
    onChange,
    step(props: SelectProps, children: ReactNode) {
      if (view) view.rerender(ui(props, children));
      else view = render(ui(props, children));
    },
  };
}

describe("D156 · without loading", () => {
  it("renders the same markup as a plain select", () => {
    const html = renderToStaticMarkup(<Select aria-label="Plan">{ab}</Select>);
    expect(html.replace(/ class="[^"]*"/, "")).toBe(
      '<select aria-label="Plan" data-psi-select=""><option value="a">A</option><option value="b">B</option></select>',
    );
  });
});

describe.each([false, true])("D156 · the value (StrictMode %s)", (strict) => {
  it.each(["value", "defaultValue"] as const)("holds %s until its option arrives", (prop) => {
    const s = stepper(strict);
    s.step({ loading: true, [prop]: "b" }, choose);
    expect(shown()).toBe("Loading…");
    expect(select()).toHaveValue("b");
    expect(submitted()).toBe("b");
    expect(row()).toBeEnabled();
    s.step({ loading: false, [prop]: "b" }, <>{choose}{ab}</>);
    expect(row()).toBeNull();
    expect(shown()).toBe("B");
    expect(submitted()).toBe("b");
    expect(s.onChange).not.toHaveBeenCalled();
  });

  it.each(["value", "defaultValue"] as const)("takes the real option for %s as soon as it arrives mid-load", (prop) => {
    const s = stepper(strict);
    s.step({ loading: true, [prop]: "b" }, choose);
    s.step({ loading: true, [prop]: "b" }, <>{choose}{ab}</>);
    expect(shown()).toBe("B");
    s.step({ loading: false, [prop]: "b" }, <>{choose}{ab}</>);
    expect(shown()).toBe("B");
  });

  it("makes the real option the default, so form.reset() returns to it", () => {
    const s = stepper(strict);
    s.step({ loading: true, defaultValue: "b" }, choose);
    s.step({ loading: false, defaultValue: "b" }, <>{choose}{ab}</>);
    fireEvent.change(select(), { target: { value: "a" } });
    document.querySelector("form")!.reset();
    expect(select()).toHaveValue("b");
  });

  it.each(["value", "defaultValue"] as const)("falls back to the placeholder when %s never arrives", (prop) => {
    const s = stepper(strict);
    s.step({ loading: true, [prop]: "gone" }, choose);
    s.step({ loading: false, [prop]: "gone" }, <>{choose}{ab}</>);
    expect(shown()).toBe("Choose…");
  });

  it("returns to a disabled placeholder, not to the first real option", () => {
    const s = stepper(strict);
    s.step({ loading: true, defaultValue: "" }, chooseDisabled);
    expect(shown()).toBe("Loading…");
    s.step({ loading: false, defaultValue: "" }, <>{chooseDisabled}{ab}</>);
    expect(shown()).toBe("Choose…");
  });

  it("with no placeholder, ends on the browser's first option", () => {
    const s = stepper(strict);
    s.step({ loading: true }, null);
    expect(shown()).toBe("Loading…");
    s.step({ loading: false }, ab);
    expect(shown()).toBe("A");
  });

  it("with choices and no empty option, shows the first option while loading", () => {
    const s = stepper(strict);
    s.step({ loading: true }, ab);
    expect(shown()).toBe("A");
    expect(submitted()).toBe("a");
  });

  it("keeps a pick made while a held default loads", async () => {
    const s = stepper(strict);
    s.step({ loading: true, defaultValue: "b" }, <>{choose}<option value="a">A</option></>);
    await userEvent.selectOptions(select(), "a");
    expect(row()).toBeDisabled();
    // Same tree shape as above, so React keeps the picked <option> instead of remounting it.
    s.step(
      { loading: false, defaultValue: "b" },
      <>{choose}<option value="a">A</option><option value="b">B</option></>,
    );
    expect(select()).toHaveValue("a");
  });

  it("drops a held default when the user picks All", async () => {
    const s = stepper(strict);
    s.step({ loading: true, defaultValue: "b" }, all);
    await userEvent.selectOptions(select(), screen.getByRole("option", { name: "All" }));
    expect(s.onChange).toHaveBeenCalledTimes(1);
    expect(shown()).toBe("Loading…");
    expect(submitted()).toBe("");
    s.step({ loading: false, defaultValue: "b" }, <>{all}{ab}</>);
    expect(shown()).toBe("All");
  });

  it("keeps a controlled refetch's value, with the status as a disabled first row", () => {
    const s = stepper(strict);
    s.step({ loading: false, value: "a" }, <>{choose}{ab}</>);
    s.step({ loading: true, value: "a" }, <>{choose}{ab}</>);
    expect(shown()).toBe("A");
    expect(select().options[0]).toBe(row());
    expect(row()).toBeDisabled();
    expect(row()!.value).not.toBe("a");
    s.step({ loading: false, value: "a" }, <>{choose}{ab}</>);
    expect(shown()).toBe("A");
  });

  it("snaps back to the real option when a controlled caller refuses a pick mid-refetch", async () => {
    const s = stepper(strict);
    s.step({ loading: true, value: "a" }, <>{choose}{ab}</>);
    await userEvent.selectOptions(select(), "b");
    expect(shown()).toBe("A");
    expect(submitted()).toBe("a");
  });

  it("keeps an uncontrolled pick through a refetch", async () => {
    const s = stepper(strict);
    s.step({ loading: false }, <>{choose}{ab}</>);
    await userEvent.selectOptions(select(), "b");
    s.step({ loading: true }, <>{choose}{ab}</>);
    expect(shown()).toBe("B");
    s.step({ loading: false }, <>{choose}{ab}</>);
    expect(shown()).toBe("B");
  });
});

describe.each([
  ["controlled", { value: "" }],
  ["uncontrolled", {}],
] as const)("D156 · an empty value, %s", (_name, value) => {
  describe.each([false, true])("StrictMode %s", (strict) => {
    it("keeps All through a refetch with the options kept", () => {
      const s = stepper(strict);
      s.step({ loading: false, ...value }, <>{all}{ab}</>);
      s.step({ loading: true, ...value }, <>{all}{ab}</>);
      expect(shown()).toBe("All");
      expect(submitted()).toBe("");
    });

    it("keeps Choose… through a refetch, disabled or not", () => {
      const s = stepper(strict);
      const empty = "value" in value ? value : { defaultValue: "" };
      s.step({ loading: false, ...empty }, <>{chooseDisabled}{ab}</>);
      s.step({ loading: true, ...empty }, <>{chooseDisabled}{ab}</>);
      expect(shown()).toBe("Choose…");
    });

    it.each([["All", all], ["a disabled Choose…", chooseDisabled], ["nothing", null]])(
      "reads Loading… on a first load with only %s",
      (_label, children) => {
        const s = stepper(strict);
        s.step({ loading: true, ...value }, children);
        expect(shown()).toBe("Loading…");
      },
    );

    it("reads Loading… when the only other options are disabled", () => {
      const s = stepper(strict);
      s.step({ loading: true, ...value }, <>{all}<option value="a" disabled>A</option></>);
      expect(shown()).toBe("Loading…");
    });

    it("reads Loading… when the options are cleared with loading, then All", () => {
      const s = stepper(strict);
      s.step({ loading: false, ...value }, <>{all}{ab}</>);
      s.step({ loading: true, ...value }, all);
      expect(shown()).toBe("Loading…");
      s.step({ loading: false, ...value }, <>{all}{ab}</>);
      expect(shown()).toBe("All");
    });

    it("reads Loading… when the options are cleared a render later", () => {
      const s = stepper(strict);
      s.step({ loading: true, ...value }, <>{all}{ab}</>);
      expect(shown()).toBe("All");
      s.step({ loading: true, ...value }, all);
      expect(shown()).toBe("Loading…");
    });

    it("returns to All as soon as options arrive mid-load", () => {
      const s = stepper(strict);
      s.step({ loading: true, ...value }, all);
      s.step({ loading: true, ...value }, <>{all}{ab}</>);
      expect(shown()).toBe("All");
    });
  });
});

it("D156 · All with a value of its own stays on a first load", () => {
  const s = stepper(false);
  s.step({ loading: true, value: "all" }, <option value="all">All</option>);
  expect(shown()).toBe("All");
});

describe("D156 · the element", () => {
  it("required blocks with no value and passes with a held one", () => {
    const s = stepper(false);
    s.step({ loading: true, required: true, value: "" }, choose);
    expect(select().validity.valueMissing).toBe(true);
    s.step({ loading: true, required: true, value: "b" }, choose);
    expect(select().validity.valueMissing).toBe(false);
  });

  it("keeps the same enabled, focused element and the caller's ref", () => {
    const ref = createRef<HTMLSelectElement>();
    const s = stepper(false);
    s.step({ loading: true, ref }, choose);
    const before = select();
    act(() => before.focus());
    expect(before).toBeEnabled();
    s.step({ loading: false, ref }, <>{choose}{ab}</>);
    s.step({ loading: true, ref }, <>{choose}{ab}</>);
    expect(select()).toBe(before);
    expect(ref.current).toBe(before);
    expect(before).toHaveFocus();
  });

  it("calls a stable callback ref once, and its cleanup on unmount", () => {
    const cleanup = vi.fn();
    const ref = vi.fn(() => cleanup);
    const view = render(<Select ref={ref}>{ab}</Select>);
    view.rerender(<Select ref={ref} loading>{ab}</Select>);
    expect(ref).toHaveBeenCalledTimes(1);
    view.unmount();
    expect(cleanup).toHaveBeenCalledTimes(1);
  });

  it("takes a translated loadingMessage", () => {
    const s = stepper(false);
    s.step({ loading: true, loadingMessage: "Lädt…" }, choose);
    expect(shown()).toBe("Lädt…");
  });

  it("is not aria-busy, and leaves a Field's description in place", () => {
    const ui = (loading: boolean) => (
      <Field label="Plan" description="Billed monthly">
        <Select loading={loading}>{loading ? choose : <>{choose}{ab}</>}</Select>
      </Field>
    );
    const view = render(ui(false));
    const described = select().getAttribute("aria-describedby");
    expect(described).toBeTruthy();
    view.rerender(ui(true));
    expect(select()).toHaveAttribute("aria-describedby", described);
    expect(select()).not.toHaveAttribute("aria-busy");
    view.rerender(ui(false));
    expect(select()).toHaveAttribute("aria-describedby", described);
  });
});

describe("D156 · the live region", () => {
  it("says nothing without focus, on mount or after", () => {
    const s = stepper(false);
    s.step({ loading: true }, choose);
    expect(region()).toHaveTextContent("");
    s.step({ loading: false }, <>{choose}{ab}</>);
    expect(region()).toHaveTextContent("");
  });

  it("says the start and the end while focused, and empties on blur", () => {
    const onBlur = vi.fn();
    const s = stepper(false);
    s.step({ loading: false, onBlur }, choose);
    act(() => select().focus());
    s.step({ loading: true, onBlur }, choose);
    expect(region()).toHaveAttribute("aria-live", "polite");
    expect(region()).toHaveTextContent("Loading…");
    s.step({ loading: false, onBlur, loadedMessage: "Geladen" }, <>{choose}{ab}</>);
    expect(region()).toHaveTextContent("Geladen");
    act(() => select().blur());
    expect(region()).toHaveTextContent("");
    expect(onBlur).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["in error", { error: true }, <>{choose}{ab}</>],
    ["without a choice", {}, choose],
  ] as const)("does not say loaded when it ends %s", (_name, props, children) => {
    const s = stepper(false);
    s.step({ loading: true }, choose);
    act(() => select().focus());
    s.step({ loading: false, ...props }, children);
    expect(region()).toHaveTextContent("");
  });

  it("does not say loaded when the Field is in error", () => {
    const ui = (loading: boolean) => (
      <Field label="Plan" error={loading ? undefined : "Plans didn't load."}>
        <Select loading={loading}>{choose}{ab}</Select>
      </Field>
    );
    const view = render(ui(true));
    act(() => select().focus());
    view.rerender(ui(false));
    expect(region()).toHaveTextContent("");
  });

  it("is absent with announce={false}", () => {
    const s = stepper(false);
    s.step({ loading: true, announce: false }, choose);
    expect(region()).toBeNull();
    expect(shown()).toBe("Loading…");
  });
});

const settle = () => act(async () => { await new Promise((r) => setTimeout(r, 5)); });
const SENTINEL = "psi-select-loading";
const aOnly = <>{choose}<option value="a">A</option></>;
const flat = <>{choose}<option value="a">A</option><option value="b">B</option></>;

describe.each([false, true])("D156 · form.reset() mid-load (StrictMode %s)", (strict) => {
  it("goes back to the held default after a pick, never to the sentinel", async () => {
    const s = stepper(strict);
    s.step({ loading: true, defaultValue: "b" }, aOnly);
    fireEvent.change(select(), { target: { value: "a" } });
    document.querySelector("form")!.reset();
    expect(select().value).not.toBe(SENTINEL);
    expect(submitted()).not.toBe(SENTINEL);
    await settle();
    expect(shown()).toBe("Loading…");
    expect(submitted()).toBe("b");
    expect(row()).toBeEnabled();
    s.step({ loading: true, defaultValue: "b" }, aOnly);
    expect(submitted()).toBe("b");
    expect(row()).toBeEnabled();
    s.step({ loading: false, defaultValue: "b" }, flat);
    expect(shown()).toBe("B");
    expect(s.onChange).toHaveBeenCalledTimes(1);
  });

  it("keeps the default when the row already holds it", async () => {
    const s = stepper(strict);
    s.step({ loading: true, defaultValue: "b" }, choose);
    document.querySelector("form")!.reset();
    await settle();
    expect(shown()).toBe("Loading…");
    expect(submitted()).toBe("b");
    s.step({ loading: false, defaultValue: "b" }, <>{choose}{ab}</>);
    expect(shown()).toBe("B");
  });

  it("leaves the right value when loading ends before the reset timer runs", async () => {
    const s = stepper(strict);
    s.step({ loading: true, defaultValue: "b" }, aOnly);
    fireEvent.change(select(), { target: { value: "a" } });
    document.querySelector("form")!.reset();
    s.step({ loading: false, defaultValue: "b" }, flat);
    await settle();
    expect(shown()).toBe("B");
    expect(submitted()).toBe("b");
    expect(row()).toBeNull();
  });

  it("is silent when it unmounts before the reset timer runs", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const s = stepper(strict);
    s.step({ loading: true, defaultValue: "b" }, aOnly);
    const form = document.querySelector("form")!;
    form.reset();
    cleanup();
    await settle();
    expect(error).not.toHaveBeenCalled();
    error.mockRestore();
  });
});

describe.each([false, true])("D156 · a prevented or superseded reset (StrictMode %s)", (strict) => {
  const mount = (loading: boolean, children: ReactNode, onReset?: (e: React.FormEvent) => void) => {
    const form = (
      <form onReset={onReset}>
        <Select name="x" aria-label="Plan" loading={loading} defaultValue="b">{children}</Select>
      </form>
    );
    return strict ? <StrictMode>{form}</StrictMode> : form;
  };
  const prevent = (e: React.FormEvent) => e.preventDefault();

  it("keeps the pick when the reset is prevented and the timer runs", async () => {
    render(mount(true, aOnly, prevent));
    fireEvent.change(select(), { target: { value: "a" } });
    document.querySelector("form")!.reset();
    await settle();
    expect(select().value).toBe("a");
    expect(submitted()).toBe("a");
  });

  it("keeps the pick when the reset is prevented and the load ends first", async () => {
    const view = render(mount(true, aOnly, prevent));
    fireEvent.change(select(), { target: { value: "a" } });
    document.querySelector("form")!.reset();
    view.rerender(mount(false, flat, prevent));
    await settle();
    expect(select().value).toBe("a");
    expect(submitted()).toBe("a");
  });

  it("reads the current defaultValue at reset time", async () => {
    const ui = (dv: string) => (
      <form>
        <Select name="x" aria-label="Plan" loading defaultValue={dv}>{aOnly}</Select>
      </form>
    );
    const view = render(strict ? <StrictMode>{ui("b")}</StrictMode> : ui("b"));
    view.rerender(strict ? <StrictMode>{ui("a")}</StrictMode> : ui("a"));
    document.querySelector("form")!.reset();
    await settle();
    expect(select().value).toBe("a");
  });

  it("lets a pick after a reset win over the pending timer", async () => {
    render(mount(true, aOnly));
    document.querySelector("form")!.reset();
    fireEvent.change(select(), { target: { value: "a" } });
    await settle();
    expect(select().value).toBe("a");
    expect(submitted()).toBe("a");
  });
});

describe("D156 · disabled optgroup", () => {
  const grouped = (
    <>
      {all}
      <optgroup label="Archived" disabled><option value="a">A</option></optgroup>
    </>
  );

  it("offers no choice, so an empty value reads Loading…", () => {
    const s = stepper(false);
    s.step({ loading: true, value: "" }, grouped);
    expect(shown()).toBe("Loading…");
  });

  it("does not say loaded at the end", () => {
    const s = stepper(false);
    s.step({ loading: true }, grouped);
    act(() => select().focus());
    s.step({ loading: false }, grouped);
    expect(region()).toHaveTextContent("");
  });
});

describe("D156 · the element, again", () => {
  it("keeps the second of two options with the same value when it is picked", () => {
    const s = stepper(false);
    const twins = <><option value="x">First</option><option value="x">Second</option></>;
    s.step({ loading: true }, twins);
    select().options[2]!.selected = true; // [0] is the loading row
    fireEvent.change(select());
    expect(shown()).toBe("Second");
    s.step({ loading: true }, twins);
    expect(shown()).toBe("Second");
  });

  it("still lets React warn about a value without onChange", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    render(<Select aria-label="Plan" value="a" loading>{ab}</Select>);
    expect(error.mock.calls.flat().join(" ")).toMatch(/onChange/);
    error.mockRestore();
  });

  it("renders one select and no sibling without loading", () => {
    const { container } = render(<Select aria-label="Plan">{ab}</Select>);
    expect(container.children).toHaveLength(1);
    expect(container.firstElementChild!.tagName).toBe("SELECT");
  });

  it("adds only the region with loading={false}", () => {
    const { container } = render(<Select aria-label="Plan" loading={false}>{ab}</Select>);
    expect(container.children).toHaveLength(2);
    expect(row()).toBeNull();
    expect(container.children[1]).toBe(region());
  });

  it("keeps a value written through a ref while loading", () => {
    const ref = createRef<HTMLSelectElement>();
    const s = stepper(false);
    s.step({ loading: true, ref }, flat);
    ref.current!.value = "b";
    s.step({ loading: true, ref }, flat);
    expect(select()).toHaveValue("b");
    expect(shown()).toBe("B");
  });

  it("leaves the live region's size to psi-sr-only, which a sized Field skips (D175)", () => {
    render(<Select aria-label="Plan" loading>{ab}</Select>);
    expect(region()).toHaveClass("psi-sr-only");
    expect(region()).not.toHaveAttribute("style");
  });
});

describe.each([false, true])("D191 · nobody has picked, and no defaultValue (StrictMode %s)", (strict) => {
  const last = <><option value="a">A</option><option value="">None</option></>;

  it("starts at the browser's first option, not at an empty one further down", () => {
    const s = stepper(strict);
    s.step({ loading: true }, last);
    expect(shown()).toBe("A");
    expect(submitted()).toBe("a");
    s.step({ loading: false }, last);
    expect(shown()).toBe("A");
  });

  it("does so when the options arrive mid-load, and when they arrive with the end of it", () => {
    const mid = stepper(strict);
    mid.step({ loading: true }, null);
    expect(shown()).toBe("Loading…");
    mid.step({ loading: true }, last);
    expect(shown()).toBe("A");
    cleanup();
    const end = stepper(strict);
    end.step({ loading: true }, null);
    end.step({ loading: false }, last);
    expect(shown()).toBe("A");
  });

  it("skips a disabled first option, and still shows an empty first one, disabled or not", () => {
    const s = stepper(strict);
    s.step({ loading: true }, <><option value="x" disabled>X</option>{last}</>);
    expect(shown()).toBe("A");
    cleanup();
    for (const first of [choose, chooseDisabled]) {
      const t = stepper(strict);
      t.step({ loading: true }, <>{first}{ab}</>);
      expect(shown()).toBe("Choose…");
      cleanup();
    }
  });

  it("keeps the empty option when it is the one picked, through a load that clears the list", async () => {
    const s = stepper(strict);
    s.step({ loading: true }, last);
    await userEvent.selectOptions(select(), screen.getByRole("option", { name: "None" }));
    expect(shown()).toBe("None");
    s.step({ loading: true }, null);
    expect(shown()).toBe("Loading…");
    s.step({ loading: false }, last);
    expect(shown()).toBe("None");
  });

  it("keeps it for an empty defaultValue and for an empty value", () => {
    for (const prop of ["value", "defaultValue"] as const) {
      const s = stepper(strict);
      s.step({ loading: true, [prop]: "" }, last);
      expect(shown()).toBe("None");
      s.step({ loading: false, [prop]: "" }, last);
      expect(shown()).toBe("None");
      cleanup();
    }
  });

  it("starts over after form.reset() mid-load", async () => {
    vi.useFakeTimers();
    try {
      const s = stepper(strict);
      s.step({ loading: true }, last);
      fireEvent.change(select(), { target: { value: "" } });
      expect(select()).toHaveValue("");
      act(() => {
        document.querySelector("form")!.reset();
        vi.runAllTimers();
      });
      // Not shown(): jsdom caches selectedOptions across a reset.
      expect(select()).toHaveValue("a");
    } finally {
      vi.useRealTimers();
    }
  });
});

describe.each([false, true])("D191 · the default outlives a pick made while it loads (StrictMode %s)", (strict) => {
  const list = <>{choose}<option value="a">A</option></>;
  const full = <>{choose}<option value="a">A</option><option value="b">B</option></>;

  it("form.reset() after the load returns to it, and the pick stays until then", async () => {
    const s = stepper(strict);
    s.step({ loading: true, defaultValue: "b" }, list);
    await userEvent.selectOptions(select(), "a");
    s.step({ loading: false, defaultValue: "b" }, full);
    expect(select()).toHaveValue("a");
    document.querySelector("form")!.reset();
    expect(select()).toHaveValue("b");
  });

  it("does the same when its option arrived mid-load", async () => {
    const s = stepper(strict);
    s.step({ loading: true, defaultValue: "b" }, list);
    await userEvent.selectOptions(select(), "a");
    s.step({ loading: true, defaultValue: "b" }, full);
    expect(select()).toHaveValue("a");
    s.step({ loading: false, defaultValue: "b" }, full);
    expect(select()).toHaveValue("a");
    document.querySelector("form")!.reset();
    expect(select()).toHaveValue("b");
  });
});
