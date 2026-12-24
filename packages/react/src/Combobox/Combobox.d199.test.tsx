import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Combobox } from "./Combobox.js";

const options = [
  { value: "eur", label: "Euro" },
  { value: "usd", label: "US dollar" },
];
const form = () => screen.getByTestId<HTMLFormElement>("form");
const sent = () => new FormData(form()).getAll("currency");

describe("Combobox found by its name (D199)", () => {
  it("focus sent to the named input reaches the visible one", () => {
    render(<form data-testid="form"><Combobox aria-label="Currency" name="currency" options={options} defaultValue="eur" /></form>);
    (form().elements.namedItem("currency") as HTMLInputElement).focus();
    expect(screen.getByRole("combobox")).toHaveFocus();
    expect(sent()).toEqual(["eur"]);
  });

  it("multiple: is found with nothing picked, and submits nothing", async () => {
    render(<form data-testid="form"><Combobox multiple aria-label="Currency" name="currency" options={options} /></form>);
    (form().elements.namedItem("currency") as HTMLInputElement).focus();
    expect(screen.getByRole("combobox")).toHaveFocus();
    expect(sent()).toEqual([]);
    await userEvent.type(screen.getByRole("combobox"), "euro{Enter}");
    expect(sent()).toEqual(["eur"]);
    expect(form().querySelectorAll('input[name="currency"]')).toHaveLength(1);
  });

  it("multiple: each of several named inputs reaches it", () => {
    render(<form data-testid="form"><Combobox multiple aria-label="Currency" name="currency" options={options} defaultValue={["eur", "usd"]} /></form>);
    const found = form().elements.namedItem("currency") as RadioNodeList;
    expect(found).toHaveLength(2);
    (found[1] as HTMLInputElement).focus();
    expect(screen.getByRole("combobox")).toHaveFocus();
  });
});
