import { createRef, useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Field } from "../Field/Field.js";
import { Checkbox } from "./Checkbox.js";
import { CheckboxGroup, type CheckboxGroupProps } from "./CheckboxGroup.js";

const boxes = (
  <>
    <Checkbox value="email">Email</Checkbox>
    <Checkbox value="sms">SMS</Checkbox>
    <Checkbox value="push">Push</Checkbox>
  </>
);
const setup = (props: CheckboxGroupProps = {}) =>
  render(<form data-testid="form"><CheckboxGroup aria-label="Notify me by" name="by" {...props}>{props.children ?? boxes}</CheckboxGroup></form>);
const box = (name: string) => screen.getByRole<HTMLInputElement>("checkbox", { name });
const ticked = () => screen.getAllByRole<HTMLInputElement>("checkbox").filter((b) => b.checked).map((b) => b.value);
const form = () => screen.getByTestId<HTMLFormElement>("form");

describe("CheckboxGroup (D199)", () => {
  it("holds a list: ticking adds at the end, unticking removes", async () => {
    const onValueChange = vi.fn();
    setup({ defaultValue: ["push"], onValueChange });
    expect(ticked()).toEqual(["push"]);
    await userEvent.click(box("Email"));
    expect(onValueChange).toHaveBeenLastCalledWith(["push", "email"]);
    await userEvent.click(box("Push"));
    expect(onValueChange).toHaveBeenLastCalledWith(["email"]);
    expect(new FormData(form()).getAll("by")).toEqual(["email"]);
  });

  it("controlled: shows what it is given", async () => {
    const onValueChange = vi.fn();
    setup({ value: ["sms"], onValueChange });
    await userEvent.click(box("Email"));
    expect(onValueChange).toHaveBeenCalledWith(["sms", "email"]);
    expect(ticked()).toEqual(["sms"]);
  });

  it("keeps a value no box shows", async () => {
    const onValueChange = vi.fn();
    setup({ defaultValue: ["fax"], onValueChange });
    await userEvent.click(box("SMS"));
    expect(onValueChange).toHaveBeenLastCalledWith(["fax", "sms"]);
  });

  it("a box without a value keeps its own state, for Select all", async () => {
    const all = ["email", "sms"];
    function Example() {
      const [by, setBy] = useState<string[]>(["sms"]);
      return (
        <CheckboxGroup aria-label="By" value={by} onValueChange={setBy}>
          <Checkbox checked={by.length === all.length} indeterminate={by.length === 1} onChange={(e) => setBy(e.target.checked ? all : [])}>All</Checkbox>
          <Checkbox value="email">Email</Checkbox>
          <Checkbox value="sms">SMS</Checkbox>
        </CheckboxGroup>
      );
    }
    render(<Example />);
    expect(box("All").indeterminate).toBe(true);
    await userEvent.click(box("All"));
    expect(ticked()).toEqual(["on", "email", "sms"]);
    await userEvent.click(box("Email"));
    expect(box("All").checked).toBe(false);
  });

  it("calls a box's own onChange too, and disables all of them", async () => {
    const onChange = vi.fn();
    const { rerender } = render(<CheckboxGroup aria-label="By"><Checkbox value="a" onChange={onChange}>A</Checkbox></CheckboxGroup>);
    await userEvent.click(box("A"));
    expect(onChange).toHaveBeenCalledOnce();
    rerender(<CheckboxGroup aria-label="By" disabled><Checkbox value="a">A</Checkbox></CheckboxGroup>);
    expect(box("A")).toBeDisabled();
  });

  it("standalone it is a named group; its ref and attributes go to the root", () => {
    const ref = createRef<HTMLDivElement>();
    setup({ ref, id: "by", orientation: "horizontal", className: "mine" });
    const group = screen.getByRole("group", { name: "Notify me by" });
    expect(ref.current).toBe(group);
    expect(group).toHaveAttribute("id", "by");
    expect(group).toHaveClass("mine", "horizontal");
  });

  it("in a Field: the group takes the label and message, the boxes only the error", () => {
    render(<Field htmlFor="f" label="Notify me by" error="Pick one." required><CheckboxGroup>{boxes}</CheckboxGroup></Field>);
    const group = screen.getByRole("group", { name: "Notify me by" });
    expect(group).toHaveAccessibleDescription("Pick one.");
    expect(document.getElementById("f")).toBeNull();
    expect(box("Email")).toHaveAttribute("aria-invalid", "true");
    expect(box("Email")).not.toBeRequired();
    expect(box("Email")).not.toHaveAttribute("aria-describedby");
  });

  it("in a Field group: the fieldset is the one group", () => {
    render(<Field group label="Notify me by"><CheckboxGroup>{boxes}</CheckboxGroup></Field>);
    expect(screen.getAllByRole("group")).toHaveLength(1);
    expect(screen.getByRole("group")).toHaveAccessibleName("Notify me by");
  });

  it("a required Field asks for at least one, on the first enabled box", async () => {
    render(
      <Field label="By" required>
        <CheckboxGroup>
          <Checkbox value="a" disabled>A</Checkbox>
          <Checkbox value="b">B</Checkbox>
          <Checkbox value="c">C</Checkbox>
        </CheckboxGroup>
      </Field>,
    );
    expect(box("B").validationMessage).not.toBe("");
    expect(box("C").validationMessage).toBe("");
    await userEvent.click(box("C"));
    expect(box("B").validationMessage).toBe("");
  });

  it("a form reset goes back to the default, and says so", async () => {
    const onValueChange = vi.fn();
    setup({ defaultValue: ["sms"], onValueChange });
    await userEvent.click(box("Email"));
    onValueChange.mockClear();
    form().reset();
    await act(() => new Promise((done) => setTimeout(done)));
    expect(ticked()).toEqual(["sms"]);
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith(["sms"]);
    form().reset();
    await act(() => new Promise((done) => setTimeout(done)));
    expect(onValueChange).toHaveBeenCalledOnce();
  });

  it("a form reset leaves a controlled group at its value", async () => {
    const { rerender } = render(<form data-testid="form"><CheckboxGroup aria-label="By" value={["sms"]}>{boxes}</CheckboxGroup></form>);
    rerender(<form data-testid="form"><CheckboxGroup aria-label="By" value={["email"]}>{boxes}</CheckboxGroup></form>);
    form().reset();
    await act(() => new Promise((done) => setTimeout(done)));
    expect(ticked()).toEqual(["email"]);
  });

  it("keeps both changes when two boxes change at once", () => {
    const onValueChange = vi.fn();
    // Inside one handler of React's, which renders once after it.
    const button = <button onClick={() => { box("Email").click(); box("SMS").click(); }}>Both</button>;
    const both = () => act(() => screen.getByRole("button").click());
    function Controlled() {
      const [value, setValue] = useState<string[]>([]);
      return <CheckboxGroup aria-label="By" value={value} onValueChange={(next) => { onValueChange(next); setValue(next); }}>{boxes}{button}</CheckboxGroup>;
    }
    const { unmount } = render(<Controlled />);
    both();
    expect(onValueChange).toHaveBeenLastCalledWith(["email", "sms"]);
    expect(ticked()).toEqual(["email", "sms"]);
    unmount();
    render(<CheckboxGroup aria-label="By">{boxes}{button}</CheckboxGroup>);
    both();
    expect(ticked()).toEqual(["email", "sms"]);
  });

  it("a change its owner refuses is not in the next one", () => {
    const onValueChange = vi.fn();
    render(<CheckboxGroup aria-label="By" value={[]} onValueChange={onValueChange}>{boxes}</CheckboxGroup>);
    act(() => box("Email").click());
    act(() => box("SMS").click());
    expect(onValueChange).toHaveBeenLastCalledWith(["sms"]);
  });

  it("goes on asking when the box that asked leaves or is disabled by itself", () => {
    let set: (state: "all" | "off" | "gone") => void = () => {};
    function First() {
      const [state, setState] = useState<"all" | "off" | "gone">("all");
      set = setState;
      return state === "gone" ? null : <Checkbox value="a" disabled={state === "off"}>A</Checkbox>;
    }
    render(
      <form data-testid="form">
        <Field label="By" required>
          <CheckboxGroup><First /><Checkbox value="b">B</Checkbox></CheckboxGroup>
        </Field>
      </form>,
    );
    expect(box("A").validationMessage).not.toBe("");
    act(() => set("off"));
    expect(form().checkValidity()).toBe(false);
    act(() => set("all"));
    expect(box("B").validationMessage).toBe("");
    act(() => set("gone"));
    expect(form().checkValidity()).toBe(false);
  });

  it("follows the reset of a form its boxes name", async () => {
    render(
      <>
        <form id="far" data-testid="form" />
        <CheckboxGroup aria-label="By"><Checkbox value="a" form="far">A</Checkbox><Checkbox value="b" form="far">B</Checkbox></CheckboxGroup>
      </>,
    );
    act(() => box("A").click());
    form().reset();
    await act(() => new Promise((done) => setTimeout(done)));
    act(() => box("B").click());
    expect(box("A")).not.toBeChecked();
  });
});
