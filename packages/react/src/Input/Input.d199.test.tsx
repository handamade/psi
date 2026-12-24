import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Field } from "../Field/Field.js";
import { PsiProvider } from "../PsiProvider/PsiProvider.js";
import { Input } from "./Input.js";

const input = () => document.querySelector("input")!;
const box = () => document.querySelector<HTMLElement>("[data-psi-input-box]");
const clear = () => document.querySelector<HTMLButtonElement>("[data-psi-input-clear]")!;
const reveal = () => document.querySelector<HTMLButtonElement>("[data-psi-input-reveal]")!;

describe("Input without the D199 props", () => {
  it("is the bare input it was", () => {
    const { container } = render(<Input className="own" style={{ width: 90 }} placeholder="" />);
    expect(container.children).toHaveLength(1);
    expect(container.firstElementChild).toBe(input());
    expect(input()).toHaveClass("own", "input");
    expect(input()).toHaveAttribute("placeholder", "");
    expect(input()).not.toHaveAttribute("spellcheck");
  });
});

describe("Input prefix and suffix (D199)", () => {
  it("puts className and style on the box, and native attributes and the ref on the input", () => {
    const ref = vi.fn();
    render(<Input prefix="€" className="own" style={{ width: 90 }} data-testid="x" name="price" ref={ref} />);
    expect(box()).toHaveClass("own", "box");
    expect(box()!.style.width).toBe("90px");
    expect(input()).not.toHaveClass("own");
    expect(input()).toHaveAttribute("data-testid", "x");
    expect(input()).toHaveAttribute("name", "price");
    expect(input()).toHaveAttribute("data-psi-input");
    expect(input()).not.toHaveAttribute("prefix");
    expect(ref).toHaveBeenCalledWith(input());
  });

  it("reads text as the first part of the description, not as the name", () => {
    render(
      <Field label="Address" description="Lower case only">
        <Input prefix="https://" suffix=".example.com" />
      </Field>,
    );
    const field = screen.getByRole("textbox", { name: "Address" });
    expect(field).toHaveAccessibleDescription("https:// .example.com Lower case only");
    expect(screen.getByText("https://")).toHaveAttribute("aria-hidden", "true");
  });

  it("renders a number as text, 0 included", () => {
    render(<Input aria-label="Code" prefix={0} />);
    expect(input()).toHaveAccessibleDescription("0");
  });

  it("renders anything else as given, out of the description", () => {
    render(<Input aria-label="Search" suffix={<button type="button">Scan</button>} />);
    expect(screen.getByRole("button", { name: "Scan" })).toBeInTheDocument();
    expect(input()).not.toHaveAttribute("aria-describedby");
  });

  it("focuses the input on a press on an affix, and leaves a button inside one alone", async () => {
    const user = userEvent.setup();
    const onScan = vi.fn();
    render(<Input aria-label="Search" prefix="#" suffix={<button type="button" onClick={onScan}>Scan</button>} />);
    await user.click(screen.getByText("#"));
    expect(input()).toHaveFocus();
    await user.click(screen.getByRole("button", { name: "Scan" }));
    expect(onScan).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button", { name: "Scan" })).toHaveFocus();
  });

  it("keeps the input, and its focus, while an affix given as null comes and goes", () => {
    const { rerender } = render(<Input aria-label="Total" suffix={null} />);
    const before = input();
    before.focus();
    rerender(<Input aria-label="Total" suffix="EUR" />);
    expect(input()).toBe(before);
    expect(before).toHaveFocus();
  });

  it("marks the box for an error and passes the state on", () => {
    render(<Input aria-label="Total" prefix="€" error />);
    expect(box()!.className).toContain("error");
    expect(input()).toHaveAttribute("aria-invalid", "true");
  });

  it("takes each size on the box", () => {
    const { rerender } = render(<Input prefix="€" />);
    expect(box()!.className).toContain("sizeDefault");
    rerender(<Input prefix="€" size={48} />);
    expect(box()!.className).toContain("size48");
  });
});

describe("Input clearable (D199)", () => {
  it("empties an uncontrolled field through onChange and keeps the focus", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn((event: { target: { value: string } }) => event.target.value);
    render(<Input aria-label="Search" clearable defaultValue="abc" onChange={onChange} />);
    await user.click(clear());
    expect(input()).toHaveValue("");
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveReturnedWith("");
    expect(input()).toHaveFocus();
  });

  it("empties a controlled field, and leaves one whose owner refuses", async () => {
    const user = userEvent.setup();
    function Controlled({ refuse = false }: { refuse?: boolean }) {
      const [value, setValue] = useState("abc");
      return <Input aria-label="Search" clearable value={value} onChange={(event) => !refuse && setValue(event.target.value)} />;
    }
    const { unmount } = render(<Controlled />);
    await user.click(clear());
    expect(input()).toHaveValue("");
    unmount();
    render(<Controlled refuse />);
    await user.click(clear());
    expect(input()).toHaveValue("abc");
  });

  it("is named by clearLabel, the provider's word, or Clear, and is not a tab stop", () => {
    const { rerender } = render(<Input clearable />);
    expect(clear()).toHaveAccessibleName("Clear");
    expect(clear()).toHaveAttribute("tabindex", "-1");
    expect(clear()).toHaveAttribute("type", "button");
    rerender(<PsiProvider words={{ Input: { clearLabel: "Leeren" } }}><Input clearable /></PsiProvider>);
    expect(clear()).toHaveAccessibleName("Leeren");
    rerender(<PsiProvider words={{ Input: { clearLabel: "Leeren" } }}><Input clearable clearLabel="Weg" /></PsiProvider>);
    expect(clear()).toHaveAccessibleName("Weg");
  });

  it("always has a placeholder, which is how the CSS knows it is empty", () => {
    const { rerender } = render(<Input clearable />);
    expect(input()).toHaveAttribute("placeholder", " ");
    rerender(<Input clearable placeholder="Name" />);
    expect(input()).toHaveAttribute("placeholder", "Name");
  });

  it("knows whether a date is filled, which has no placeholder", async () => {
    const user = userEvent.setup();
    render(<Input aria-label="From" type="date" clearable />);
    expect(box()).toHaveAttribute("data-empty");
    fireEvent.change(input(), { target: { value: "2026-12-24" } });
    expect(box()).not.toHaveAttribute("data-empty");
    await user.click(clear());
    expect(input()).toHaveValue("");
    expect(box()).toHaveAttribute("data-empty");
  });

  it("draws no button without clearable", () => {
    render(<Input prefix="€" clearable={false} />);
    expect(clear()).toBeNull();
  });
});

describe("Input revealable (D199)", () => {
  it("shows and hides the password, and its name says what a press will do", async () => {
    const user = userEvent.setup();
    render(<Input aria-label="Password" type="password" revealable defaultValue="hunter2" />);
    expect(input()).toHaveAttribute("type", "password");
    expect(reveal()).toHaveAccessibleName("Show password");
    expect(reveal()).not.toHaveAttribute("aria-pressed");
    expect(reveal()).not.toHaveAttribute("tabindex");
    await user.click(reveal());
    expect(input()).toHaveAttribute("type", "text");
    expect(input()).toHaveValue("hunter2");
    expect(reveal()).toHaveAccessibleName("Hide password");
    await user.click(reveal());
    expect(input()).toHaveAttribute("type", "password");
  });

  it("puts the value nowhere but in the field", async () => {
    const user = userEvent.setup();
    const { container } = render(<Input aria-label="Password" type="password" revealable prefix="#" />);
    await user.type(input(), "hunter2");
    await user.click(reveal());
    expect(container.innerHTML).not.toContain("hunter2");
  });

  it("asks the browser not to spell-check, correct or capitalise it, whatever the caller says", () => {
    render(<Input type="password" revealable spellCheck autoCapitalize="words" />);
    expect(input()).toHaveAttribute("spellcheck", "false");
    expect(input()).toHaveAttribute("autocorrect", "off");
    expect(input()).toHaveAttribute("autocapitalize", "none");
  });

  it("hides it again before the form's own submit handler runs", async () => {
    const user = userEvent.setup();
    let typeAtSubmit = "";
    render(
      <form onSubmit={(event) => { event.preventDefault(); typeAtSubmit = input().type; }}>
        <Input aria-label="Password" type="password" revealable defaultValue="hunter2" />
        <button>Sign in</button>
      </form>,
    );
    await user.click(reveal());
    await user.click(screen.getByRole("button", { name: "Sign in" }));
    expect(typeAtSubmit).toBe("password");
    expect(input()).toHaveAttribute("type", "password");
    expect(reveal()).toHaveAccessibleName("Show password");
  });

  it("does not hide it when another form is submitted", async () => {
    const user = userEvent.setup();
    render(
      <>
        <form><Input aria-label="Password" type="password" revealable /></form>
        <form data-testid="other" onSubmit={(event) => event.preventDefault()} />
      </>,
    );
    await user.click(reveal());
    act(() => void fireEvent.submit(screen.getByTestId("other")));
    expect(input()).toHaveAttribute("type", "text");
  });

  it("takes its words from the props or the provider", async () => {
    const user = userEvent.setup();
    render(
      <PsiProvider words={{ Input: { showPasswordLabel: "Anzeigen", hidePasswordLabel: "Verbergen" } }}>
        <Input type="password" revealable hidePasswordLabel="Weg damit" />
      </PsiProvider>,
    );
    expect(reveal()).toHaveAccessibleName("Anzeigen");
    await user.click(reveal());
    expect(reveal()).toHaveAccessibleName("Weg damit");
  });

  it("has a button only on a password, and none that works on a disabled one", () => {
    const { rerender } = render(<Input type="text" revealable />);
    expect(reveal()).toBeNull();
    rerender(<Input type="password" revealable disabled />);
    expect(reveal()).toBeDisabled();
  });

  it("is hidden again after its type has been another", async () => {
    const user = userEvent.setup();
    const { rerender } = render(<Input type="password" revealable />);
    await user.click(reveal());
    rerender(<Input type="text" revealable />);
    rerender(<Input type="password" revealable />);
    expect(input()).toHaveAttribute("type", "password");
  });
});
