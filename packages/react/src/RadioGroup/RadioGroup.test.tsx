import { useState } from "react";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it, expect, vi } from "vitest";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { RadioGroup } from "./RadioGroup.js";
import { Radio } from "./Radio.js";
import { Field } from "../Field/Field.js";
import { Input } from "../Input/Input.js";

const options = (
  <>
    <Radio value="bug">Something is broken</Radio>
    <Radio value="idea">An idea</Radio>
    <Radio value="other">Something else</Radio>
  </>
);
const radios = () => screen.getAllByRole("radio") as HTMLInputElement[];

describe("RadioGroup (D104)", () => {
  it("renders native radios sharing one name", () => {
    render(<RadioGroup aria-label="Category">{options}</RadioGroup>);
    const names = new Set(radios().map((r) => r.name));
    expect(radios()).toHaveLength(3);
    expect(names.size).toBe(1);
    expect([...names][0]).not.toBe("");
  });

  it("calls onValueChange with the clicked radio's value", async () => {
    const onValueChange = vi.fn();
    render(<RadioGroup aria-label="Category" onValueChange={onValueChange}>{options}</RadioGroup>);
    await userEvent.click(screen.getByRole("radio", { name: "An idea" }));
    expect(onValueChange).toHaveBeenCalledWith("idea");
  });

  it("follows value when controlled", async () => {
    function Controlled() {
      const [v, setV] = useState("bug");
      return <RadioGroup aria-label="Category" value={v} onValueChange={setV}>{options}</RadioGroup>;
    }
    render(<Controlled />);
    expect(screen.getByRole("radio", { name: "Something is broken" })).toBeChecked();
    await userEvent.click(screen.getByRole("radio", { name: "Something else" }));
    expect(screen.getByRole("radio", { name: "Something else" })).toBeChecked();
    expect(screen.getByRole("radio", { name: "Something is broken" })).not.toBeChecked();
  });

  it("standalone, is a radiogroup named by its aria-label", () => {
    render(<RadioGroup aria-label="Category">{options}</RadioGroup>);
    expect(screen.getByRole("radiogroup", { name: "Category" })).toBeInTheDocument();
  });

  it("inside Field group, adds no role: the fieldset is named by the legend", () => {
    render(
      <Field group label="Category">
        <RadioGroup>{options}</RadioGroup>
      </Field>,
    );
    expect(screen.queryByRole("radiogroup")).toBeNull();
    expect(screen.getByRole("group", { name: "Category" })).toBeInTheDocument();
  });

  it("a required, invalid Field makes every radio required and aria-invalid", () => {
    render(
      <Field group label="Category" required error="Pick one.">
        <RadioGroup>{options}</RadioGroup>
      </Field>,
    );
    for (const r of radios()) {
      expect(r).toBeRequired();
      expect(r).toHaveAttribute("aria-invalid", "true");
    }
  });

  it("disabled on the group disables every radio", () => {
    render(<RadioGroup aria-label="Category" disabled>{options}</RadioGroup>);
    for (const r of radios()) expect(r).toBeDisabled();
  });

  it("keeps a name the consumer passes", () => {
    render(<RadioGroup aria-label="Category" name="category">{options}</RadioGroup>);
    for (const r of radios()) expect(r).toHaveAttribute("name", "category");
  });
});

describe("RadioGroup in a Field that is not a group (D191)", () => {
  it("takes the Field's label and message, and stays a radiogroup", () => {
    render(
      <Field label="Category" description="Pick the closest." htmlFor="category">
        <RadioGroup>{options}</RadioGroup>
      </Field>,
    );
    const group = screen.getByRole("radiogroup", { name: "Category" });
    expect(group).not.toHaveAttribute("id");
    expect(group).toHaveAccessibleDescription("Pick the closest.");
  });

  it("keeps its own id and leaves the Field's to an Input beside it, without a warning", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    render(
      <Field label="Range" htmlFor="range">
        <RadioGroup id="mine">{options}</RadioGroup>
        <Input data-testid="from" />
      </Field>,
    );
    expect(screen.getByRole("radiogroup", { name: "Range" })).toHaveAttribute("id", "mine");
    expect(document.querySelector('label[for="range"]')).toHaveProperty("control", screen.getByTestId("from"));
    expect(document.querySelectorAll('[id="range"]')).toHaveLength(1);
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });

  it("lets the Field's label win, joins the caller's description, and leaves the state on the radios", () => {
    render(
      <>
        <p id="more">See the guide.</p>
        <Field label="Category" required requiredText="(Required)" error="Pick one.">
          <RadioGroup aria-label="Kind" aria-describedby="more">{options}</RadioGroup>
        </Field>
      </>,
    );
    const group = screen.getByRole("radiogroup", { name: "Category" });
    expect(group).not.toHaveAttribute("aria-label");
    expect(group).toHaveAccessibleDescription("Pick one. See the guide.");
    expect(group).not.toHaveAttribute("aria-invalid");
    for (const r of radios()) {
      expect(r).toBeRequired();
      expect(r).toHaveAttribute("aria-invalid", "true");
    }
  });

  it("keeps the caller's name in a Field without a label", () => {
    render(<Field><RadioGroup aria-label="Kind">{options}</RadioGroup></Field>);
    expect(screen.getByRole("radiogroup", { name: "Kind" })).toBeInTheDocument();
  });

  it("takes no message in a group Field: the fieldset holds them", () => {
    render(
      <Field group label="Category" description="Pick the closest." htmlFor="category">
        <RadioGroup data-testid="g">{options}</RadioGroup>
      </Field>,
    );
    expect(screen.getByTestId("g")).not.toHaveAttribute("id");
    expect(screen.getByTestId("g")).not.toHaveAttribute("aria-describedby");
  });
});

describe("Radio in error (D108)", () => {
  it("draws the error outline on an unchecked, aria-invalid circle", () => {
    const css = readFileSync(join(import.meta.dirname, "radio-group.module.css"), "utf8");
    const rule = /\.input\[aria-invalid="true"\]:not\(:checked\)\s*\+\s*\.circle\s*\{([^}]*)\}/.exec(css)?.[1] ?? "";
    expect(rule).toMatch(/border-color:\s*var\(--psi-radio-group-circle-border-error\)/);
  });
});

describe("RadioGroup and a form's reset (D211)", () => {
  const reset = () => act(async () => {
    screen.getByTestId<HTMLFormElement>("form").reset();
    await new Promise((done) => setTimeout(done));
  });
  const chosen = () => radios().filter((r) => r.checked).map((r) => r.value);

  it("goes back to the default, says so once, and can be changed again", async () => {
    const onValueChange = vi.fn();
    render(<form data-testid="form"><RadioGroup aria-label="Category" defaultValue="bug" onValueChange={onValueChange}>{options}</RadioGroup></form>);
    await userEvent.click(radios()[1]);
    onValueChange.mockClear();
    await reset();
    expect(chosen()).toEqual(["bug"]);
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith("bug");
    await reset();
    expect(onValueChange).toHaveBeenCalledOnce();
    // The group knows of the reset: the same option can be chosen again.
    await userEvent.click(radios()[1]);
    expect(chosen()).toEqual(["idea"]);
    expect(onValueChange).toHaveBeenLastCalledWith("idea");
  });

  it("without a default goes back to none, and reports nothing", async () => {
    const onValueChange = vi.fn();
    render(<form data-testid="form"><RadioGroup aria-label="Category" onValueChange={onValueChange}>{options}</RadioGroup></form>);
    await userEvent.click(radios()[1]);
    onValueChange.mockClear();
    await reset();
    expect(chosen()).toEqual([]);
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it("leaves a controlled group at its value", async () => {
    const onValueChange = vi.fn();
    const ui = (value: string) => <form data-testid="form"><RadioGroup aria-label="Category" value={value} onValueChange={onValueChange}>{options}</RadioGroup></form>;
    const { rerender } = render(ui("bug"));
    rerender(ui("idea"));
    await reset();
    expect(chosen()).toEqual(["idea"]);
    expect(onValueChange).not.toHaveBeenCalled();
  });
});

describe("A Radio without a visible label (D211)", () => {
  it("is named by aria-label or aria-labelledby, which win over the text", () => {
    render(
      <RadioGroup aria-label="Address">
        <span id="office">Office</span>
        <Radio value="home" aria-label="Home" />
        <Radio value="office" aria-labelledby="office" />
        <Radio value="other" aria-label="Another address" description="Type it below.">Other</Radio>
      </RadioGroup>,
    );
    expect(radios()[0]).toHaveAccessibleName("Home");
    expect(radios()[1]).toHaveAccessibleName("Office");
    expect(radios()[2]).toHaveAccessibleName("Another address");
    expect(radios()[2]).toHaveAccessibleDescription("Type it below.");
  });
});
