import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { Combobox } from "./Combobox.js";

const options = ["Tokyo", "Osaka", "Kyoto"].map((label) => ({ value: label.toLowerCase(), label }));
const input = () => screen.getByRole<HTMLInputElement>("combobox");

// An input method for Chinese, Japanese or Korean takes these keys to choose a word (D226).
describe.each([
  ["while a word is composed", { isComposing: true }],
  ["just after one, as Safari sends it", { keyCode: 229 }],
])("a key of an input method, %s", (_, composing) => {
  const press = (key: string) => fireEvent.keyDown(input(), { key, ...composing });

  it.each(["Enter", "Escape", "Tab", "ArrowDown", "ArrowUp", "PageDown", "PageUp"])("%s leaves the open list alone", async (key) => {
    const onValueChange = vi.fn();
    const onKeyDown = vi.fn();
    render(<Combobox aria-label="City" options={options} onValueChange={onValueChange} onKeyDown={onKeyDown} />);
    await userEvent.type(input(), "o{ArrowDown}");
    const highlighted = input().getAttribute("aria-activedescendant");
    expect(highlighted).toBeTruthy();
    onKeyDown.mockClear();

    expect(press(key)).toBe(true);
    expect(input()).toHaveAttribute("aria-expanded", "true");
    expect(input()).toHaveAttribute("aria-activedescendant", highlighted);
    expect(input()).toHaveValue("o");
    expect(onValueChange).not.toHaveBeenCalled();
    expect(onKeyDown).toHaveBeenCalledOnce();
  });

  it.each(["Enter", "Escape"])("%s keeps the text when the list is closed", async (key) => {
    render(<Combobox aria-label="City" options={options} defaultValue="tokyo" open={false} />);
    await userEvent.clear(input());
    await userEvent.type(input(), "Ky");
    press(key);
    expect(input()).toHaveValue("Ky");
  });

  it.each(["ArrowDown", "ArrowUp"])("%s does not open the list", (key) => {
    render(<Combobox aria-label="City" options={options} />);
    press(key);
    expect(input()).toHaveAttribute("aria-expanded", "false");
  });

  it("Enter and Backspace leave several values as they are", async () => {
    const onValueChange = vi.fn();
    render(<Combobox multiple aria-label="City" options={options} defaultValue={["tokyo"]} onValueChange={onValueChange} />);
    await userEvent.click(input());
    press("Backspace");
    await userEvent.type(input(), "o");
    press("Enter");
    expect(onValueChange).not.toHaveBeenCalled();
  });
});
