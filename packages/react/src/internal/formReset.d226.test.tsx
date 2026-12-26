import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Checkbox } from "../Checkbox/Checkbox.js";
import { Select } from "../Select/Select.js";
import { Switch } from "../Switch/Switch.js";

const form = () => screen.getByTestId<HTMLFormElement>("form");
const reset = () => act(async () => { form().reset(); await new Promise((done) => setTimeout(done, 5)); });

describe("a form's reset (D226)", () => {
  it.each([["Checkbox", Checkbox, "checkbox"], ["Switch", Switch, "switch"]] as const)("%s keeps the app's `checked`", async (_, Box, role) => {
    function App() {
      const [on, setOn] = useState(false);
      return <form data-testid="form"><Box checked={on} onChange={(e) => setOn(e.target.checked)}>Mail</Box><output>{String(on)}</output></form>;
    }
    render(<App />);
    await userEvent.click(screen.getByRole(role));
    await reset();
    expect(screen.getByRole("status")).toHaveTextContent("true");
    expect(screen.getByRole(role)).toBeChecked();
    await userEvent.click(screen.getByRole(role));
    expect(screen.getByRole("status")).toHaveTextContent("false");
  });

  it.each([["Checkbox", Checkbox, "checkbox"], ["Switch", Switch, "switch"]] as const)("%s without `checked` reports the first press after it", async (_, Box, role) => {
    const onChange = vi.fn();
    render(<form data-testid="form"><Box onChange={onChange}>Mail</Box></form>);
    await userEvent.click(screen.getByRole(role));
    await reset();
    expect(screen.getByRole(role)).not.toBeChecked();
    await userEvent.click(screen.getByRole(role));
    expect(screen.getByRole(role)).toBeChecked();
    expect(onChange).toHaveBeenCalledTimes(2);
  });

  it("Select keeps the app's `value`", async () => {
    function App() {
      const [city, setCity] = useState("ams");
      return <form data-testid="form"><Select aria-label="City" value={city} onChange={(e) => setCity(e.target.value)}><option value="ams">A</option><option value="ber">B</option></Select></form>;
    }
    render(<App />);
    await userEvent.selectOptions(screen.getByRole("combobox"), "ber");
    await reset();
    expect(screen.getByRole("combobox")).toHaveValue("ber");
  });
});
