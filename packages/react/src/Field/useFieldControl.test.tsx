import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { Field } from "./Field.js";
import { useFieldControl } from "./useFieldControl.js";

/** A control Psi did not write: a combobox-shaped div. */
function Custom() {
  const props = useFieldControl();
  return <div role="combobox" tabIndex={0} aria-expanded="false" data-testid="custom" {...props} />;
}

describe("useFieldControl (D84)", () => {
  it("returns the Field's wiring as spreadable props", () => {
    render(
      <Field label="Airline" error="Pick one." required>
        <Custom />
      </Field>,
    );
    const el = screen.getByTestId("custom");
    expect(el.id).not.toBe("");
    expect(screen.getByText("Airline")).toHaveAttribute("for", el.id);
    // A <label for> names only a labelable element, and a div is not one — so
    // the hook must also hand over aria-labelledby, or the control has no name.
    expect(el).toHaveAttribute("aria-labelledby", screen.getByText("Airline").id);
    expect(screen.getByRole("combobox", { name: "Airline" })).toBe(el);
    expect(el).toHaveAttribute("aria-describedby", screen.getByText("Pick one.").id);
    expect(el).toHaveAttribute("aria-invalid", "true");
    expect(el).toHaveAttribute("aria-required", "true");
    expect(el).toHaveAttribute("required");
  });

  it("omits the flags a Field does not set, rather than writing false", () => {
    render(
      <Field label="Airline" description="Optional.">
        <Custom />
      </Field>,
    );
    const el = screen.getByTestId("custom");
    expect(el).toHaveAttribute("aria-describedby", screen.getByText("Optional.").id);
    expect(screen.getByRole("combobox", { name: "Airline" })).toBe(el);
    expect(el).not.toHaveAttribute("aria-invalid");
    expect(el).not.toHaveAttribute("aria-required");
    expect(el).not.toHaveAttribute("required");
  });

  it("returns an empty object outside a Field", () => {
    let seen: unknown;
    function Probe() {
      seen = useFieldControl();
      return null;
    }
    render(<Probe />);
    expect(seen).toEqual({});
  });
});

/** A native control Psi did not write: a file input inside its trigger. */
function NativeFile() {
  const props = useFieldControl({ native: true });
  return (
    <label>
      <input type="file" data-testid="file" {...props} />
      Choose a file
    </label>
  );
}

describe("useFieldControl({ native: true }) (D155)", () => {
  it("leaves out aria-labelledby and aria-required, and keeps the rest", () => {
    let seen: Record<string, unknown> = {};
    function Probe() {
      seen = { ...useFieldControl({ native: true }) };
      return null;
    }
    render(
      <Field label="Passport scan" error="Add a scan." required htmlFor="scan">
        <Probe />
      </Field>,
    );
    expect(seen).toEqual({ id: "scan", "aria-describedby": "scan-message", "aria-invalid": true, required: true });
  });

  it("names a file input by the Field's label and its trigger's words", () => {
    render(
      <Field label="Passport scan" error="Add a scan." required requiredText="(Required)">
        <NativeFile />
      </Field>,
    );
    const el = screen.getByTestId("file");
    expect(el).toHaveAccessibleName("Passport scan Choose a file");
    expect(el).toHaveAccessibleDescription("Add a scan.");
    expect(el).toBeRequired();
    expect(el).toBeInvalid();
  });

  it("returns an empty object outside a Field", () => {
    let seen: unknown;
    function Probe() {
      seen = useFieldControl({ native: true });
      return null;
    }
    render(<Probe />);
    expect(seen).toEqual({});
  });
});
