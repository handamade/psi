import { describe, it, expect, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createRef } from "react";
import { Switch } from "./Switch.js";
import { Field } from "../Field/Field.js";

describe("Switch", () => {
  it("renders a switch with label text", () => {
    render(<Switch>Dark mode</Switch>);
    expect(
      screen.getByRole("switch", { name: "Dark mode" }),
    ).toBeInTheDocument();
  });

  it("toggles checked state via click", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Switch onChange={onChange}>Toggle</Switch>);
    const sw = screen.getByRole("switch", { name: "Toggle" });
    expect(sw).not.toBeChecked();
    await user.click(sw);
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it("renders checked when controlled", () => {
    render(
      <Switch checked onChange={() => {}}>
        On
      </Switch>,
    );
    expect(screen.getByRole("switch", { name: "On" })).toBeChecked();
  });

  it("supports disabled", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <Switch disabled onChange={onChange}>
        Disabled
      </Switch>,
    );
    const sw = screen.getByRole("switch", { name: "Disabled" });
    expect(sw).toBeDisabled();
    await user.click(sw);
    expect(onChange).not.toHaveBeenCalled();
  });

  it("forwards ref", () => {
    const ref = createRef<HTMLInputElement>();
    render(<Switch ref={ref}>Ref</Switch>);
    expect(ref.current).toBeInstanceOf(HTMLInputElement);
    expect(ref.current!.type).toBe("checkbox");
  });

  it("has role=switch", () => {
    render(<Switch>Mode</Switch>);
    const sw = screen.getByRole("switch");
    expect(sw).toBeInTheDocument();
  });

  it("applies disabled class to label", () => {
    const { container } = render(<Switch disabled>Disabled</Switch>);
    const label = container.querySelector("label")!;
    expect(label.className).toContain("disabled");
  });

  it("toggles with Space via keyboard", async () => {
    const user = userEvent.setup();
    render(<Switch>Notify</Switch>);
    await user.tab();
    expect(screen.getByRole("switch")).toHaveFocus();
    await user.keyboard(" ");
    expect(screen.getByRole("switch")).toBeChecked();
  });

  it("hides the native input via the shared psi-sr-only utility, not a private class (D80)", () => {
    const { container } = render(<Switch />);
    const input = container.querySelector("input")!;
    const classes = input.className.split(" ");
    expect(classes).toContain("psi-sr-only");
    expect(classes).not.toContain("undefined");
  });
});

describe("Switch in a Field that is not a group (D135)", () => {
  it("is named by the Field's label and its own, described by the message, invalid and required", () => {
    render(
      <Field label="Notifications" error="Choose one." required>
        <Switch>Email me weekly</Switch>
      </Field>,
    );
    const box = screen.getByRole("switch", { name: /^Notifications.*Email me weekly$/ });
    expect(box).toHaveAttribute("aria-describedby", screen.getByText("Choose one.").id);
    expect(box).toHaveAttribute("aria-invalid", "true");
    expect(box).toBeRequired();
  });

  it("without a Field label keeps its own name and still takes the message", () => {
    render(
      <Field error="You must accept the terms.">
        <Switch>I accept the terms</Switch>
      </Field>,
    );
    const box = screen.getByRole("switch", { name: "I accept the terms" });
    expect(box).toHaveAccessibleDescription("You must accept the terms.");
    expect(box).toHaveAttribute("aria-invalid", "true");
  });

  it("in a valid Field is neither invalid nor required", () => {
    render(
      <Field label="Notifications" description="Weekly.">
        <Switch>Email me weekly</Switch>
      </Field>,
    );
    const box = screen.getByRole("switch");
    expect(box).not.toHaveAttribute("aria-invalid");
    expect(box).not.toBeRequired();
  });
});

describe("Switch in a group Field (D135)", () => {
  it("takes aria-invalid, and not required, from an invalid group Field, as Checkbox does", () => {
    render(
      <Field group label="Alerts" error="Pick one." required>
        <Switch>Push</Switch>
        <Switch>SMS</Switch>
      </Field>,
    );
    for (const sw of screen.getAllByRole("switch")) {
      expect(sw).toHaveAttribute("aria-invalid", "true");
      expect(sw).not.toBeRequired();
      expect(sw).not.toHaveAttribute("id");
    }
  });
});

describe("Switch under the pointer (D240)", () => {
  const pointer = (type: "pointerover" | "pointerout" | "pointerup", el: Element, pointerType: string) =>
    fireEvent(el, Object.assign(new MouseEvent(type, { bubbles: true, relatedTarget: document.body }), { pointerType }));
  const parts = () => {
    const box = screen.getByRole("switch");
    return { box, label: box.closest("label")! };
  };

  it.each(["mouse", "pen"])("notes the state it is in when a %s arrives, and forgets it when it leaves", (kind) => {
    render(<Switch defaultChecked>Alerts</Switch>);
    const { label } = parts();
    expect(label).not.toHaveAttribute("data-psi-switch-lean");
    pointer("pointerover", label, kind);
    expect(label).toHaveAttribute("data-psi-switch-lean", "on");
    pointer("pointerout", label, kind);
    expect(label).not.toHaveAttribute("data-psi-switch-lean");
  });

  it("does nothing for a finger", () => {
    render(<Switch>Alerts</Switch>);
    const { label } = parts();
    pointer("pointerover", label, "touch");
    expect(label).not.toHaveAttribute("data-psi-switch-lean");
  });

  it("after a click it waits for the pointer to come back", () => {
    render(<Switch>Alerts</Switch>);
    const { box, label } = parts();
    pointer("pointerover", label, "mouse");
    expect(label).toHaveAttribute("data-psi-switch-lean", "off");
    fireEvent.click(label);
    expect(box).toBeChecked();
    expect(label).toHaveAttribute("data-psi-switch-lean", "done");
    pointer("pointerout", label, "mouse");
    pointer("pointerover", label, "mouse");
    expect(label).toHaveAttribute("data-psi-switch-lean", "on");
  });

  it("stops leaning at the release, before the change", () => {
    render(<Switch>Alerts</Switch>);
    const { box, label } = parts();
    pointer("pointerover", label, "mouse");
    pointer("pointerup", label, "mouse");
    expect(box).not.toBeChecked();
    expect(label).toHaveAttribute("data-psi-switch-lean", "done");
  });

  it("content swapped under the pointer by a click does not count as a return", () => {
    const { rerender } = render(<Switch><i>Off</i></Switch>);
    const { label } = parts();
    pointer("pointerover", screen.getByText("Off"), "mouse");
    fireEvent.click(label);
    rerender(<Switch><b>On</b></Switch>);
    pointer("pointerover", screen.getByText("On"), "mouse");
    expect(label).toHaveAttribute("data-psi-switch-lean", "done");
  });

  it("a key under the pointer counts as a click does, and one without a pointer leaves no mark", async () => {
    render(<Switch>Alerts</Switch>);
    const { box, label } = parts();
    box.focus();
    await userEvent.keyboard(" ");
    expect(box).toBeChecked();
    expect(label).not.toHaveAttribute("data-psi-switch-lean");
    pointer("pointerover", label, "mouse");
    await userEvent.keyboard(" ");
    expect(label).toHaveAttribute("data-psi-switch-lean", "done");
  });

  it("a click on a link in the label does not use it up", () => {
    render(<Switch>Agree to the <a href="#terms">terms</a></Switch>);
    const { box, label } = parts();
    pointer("pointerover", label, "mouse");
    pointer("pointerup", screen.getByRole("link"), "mouse");
    fireEvent.click(screen.getByRole("link"));
    expect(box).not.toBeChecked();
    expect(label).toHaveAttribute("data-psi-switch-lean", "off");
  });

  it("changed by the app, it keeps the state the pointer found, which no longer matches", () => {
    const { rerender } = render(<Switch checked={false} onChange={() => {}}>Alerts</Switch>);
    const { box, label } = parts();
    pointer("pointerover", label, "mouse");
    rerender(<Switch checked onChange={() => {}}>Alerts</Switch>);
    expect(box).toBeChecked();
    expect(label).toHaveAttribute("data-psi-switch-lean", "off");
  });
});
