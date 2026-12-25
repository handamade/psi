import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Combobox } from "./Combobox.js";

const options = [
  { value: "eur", label: "Euro" },
  { value: "usd", label: "Dollar" },
];
const pick = async (label: string) => {
  await userEvent.click(screen.getByRole("combobox"));
  await userEvent.click(screen.getByRole("option", { name: label, hidden: true }));
};

let warn: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  warn = vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => {
  warn.mockRestore();
  vi.unstubAllEnvs();
});

describe("Combobox: onValueChange, once onChange (D208)", () => {
  it("calls onValueChange with the value, and warns of nothing", async () => {
    const onValueChange = vi.fn();
    render(<Combobox aria-label="Currency" options={options} onValueChange={onValueChange} />);
    await pick("Dollar");
    expect(onValueChange.mock.calls).toEqual([["usd"]]);
    expect(warn).not.toHaveBeenCalled();
  });

  it("calls it with every value with `multiple`", async () => {
    const onValueChange = vi.fn();
    render(<Combobox aria-label="Currency" multiple defaultValue={["eur"]} options={options} onValueChange={onValueChange} />);
    await pick("Dollar");
    expect(onValueChange.mock.calls).toEqual([[["eur", "usd"]]]);
  });

  it("still calls onChange, alone or with `multiple`, and names the new prop once", async () => {
    const onChange = vi.fn();
    const { rerender } = render(<Combobox aria-label="Currency" options={options} onChange={onChange} />);
    await pick("Euro");
    expect(onChange.mock.calls).toEqual([["eur"]]);
    rerender(<Combobox aria-label="Currency" options={options} onChange={onChange} />);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0]![0]).toMatch(/Combobox.*`onChange` is now `onValueChange`/);

    const onMany = vi.fn();
    render(<Combobox aria-label="Many" multiple options={[{ value: "a", label: "Alpha" }]} onChange={onMany} />);
    await userEvent.click(screen.getByRole("combobox", { name: "Many" }));
    await userEvent.click(screen.getByRole("option", { name: "Alpha", hidden: true }));
    expect(onMany.mock.calls).toEqual([[["a"]]]);
  });

  it("calls only onValueChange when both are given, and says so", async () => {
    const onChange = vi.fn();
    const onValueChange = vi.fn();
    render(<Combobox aria-label="Currency" options={options} onChange={onChange} onValueChange={onValueChange} />);
    await pick("Euro");
    expect(onValueChange).toHaveBeenCalledTimes(1);
    expect(onChange).not.toHaveBeenCalled();
    expect(warn.mock.calls[0]![0]).toMatch(/only `onValueChange` is called/);
  });

  it("warns of nothing in production", () => {
    vi.stubEnv("NODE_ENV", "production");
    render(<Combobox aria-label="Currency" options={options} onChange={() => {}} />);
    expect(warn).not.toHaveBeenCalled();
  });
});
