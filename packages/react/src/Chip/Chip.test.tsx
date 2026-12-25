import { createRef, useState } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Field } from "../Field/Field.js";
import { Count } from "../Count/Count.js";
import { Chip } from "./Chip.js";
import { ChipGroup } from "./ChipGroup.js";

afterEach(() => vi.restoreAllMocks());

const chip = (name: string) => screen.getByRole("button", { name });
const on = () => screen.getAllByRole("button", { pressed: true }).map((b) => b.textContent);
const chips = (
  <>
    <Chip value="open">Open</Chip>
    <Chip value="paid">Paid</Chip>
    <Chip value="late">Late</Chip>
  </>
);

describe("Chip alone (D206)", () => {
  it("is a toggle button that submits nothing", async () => {
    const onSubmit = vi.fn((e: React.FormEvent) => e.preventDefault());
    const onSelectedChange = vi.fn();
    render(<form onSubmit={onSubmit}><Chip onSelectedChange={onSelectedChange}>Unread</Chip></form>);
    expect(chip("Unread")).toHaveAttribute("aria-pressed", "false");
    expect(chip("Unread").querySelector("svg")).toBeNull();
    await userEvent.click(chip("Unread"));
    expect(chip("Unread")).toHaveAttribute("aria-pressed", "true");
    expect(chip("Unread").querySelector("svg")).not.toBeNull();
    expect(onSelectedChange).toHaveBeenLastCalledWith(true);
    await userEvent.click(chip("Unread"));
    expect(onSelectedChange).toHaveBeenLastCalledWith(false);
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("starts on with defaultSelected, and shows what it is given when controlled", async () => {
    render(<><Chip defaultSelected>Mine</Chip><Chip selected={false}>Held</Chip></>);
    expect(on()).toEqual(["Mine"]);
    await userEvent.click(chip("Held"));
    expect(on()).toEqual(["Mine"]);
  });

  it("passes its button's attributes, handlers and ref on", async () => {
    const ref = createRef<HTMLButtonElement>();
    const onClick = vi.fn();
    render(<Chip ref={ref} className="mine" data-x="1" onClick={onClick}>Mine</Chip>);
    expect(ref.current).toBe(chip("Mine"));
    expect(chip("Mine")).toHaveClass("mine");
    expect(chip("Mine")).toHaveAttribute("data-x", "1");
    await userEvent.click(chip("Mine"));
    expect(onClick).toHaveBeenCalledOnce();
  });

  it("onClick can stop the change", async () => {
    render(<Chip onClick={(e) => e.preventDefault()}>Mine</Chip>);
    await userEvent.click(chip("Mine"));
    expect(chip("Mine")).toHaveAttribute("aria-pressed", "false");
  });

  it("aria-disabled keeps focus and does nothing; disabled takes no press", async () => {
    const change = vi.fn();
    const outer = vi.fn();
    render(<div onClick={outer}><Chip aria-disabled onSelectedChange={change}>Held</Chip><Chip disabled onSelectedChange={change}>Off</Chip></div>);
    await userEvent.click(chip("Off"));
    await userEvent.click(chip("Held"));
    expect(chip("Held")).toHaveFocus();
    expect(chip("Off")).toBeDisabled();
    expect(change).not.toHaveBeenCalled();
    expect(outer).not.toHaveBeenCalled();
  });

  it("draws a count after the label and adds it to the name (D208)", () => {
    const { rerender } = render(<Chip count={<Count value={3} />}>Open</Chip>);
    const chip = screen.getByRole("button", { name: "Open 3" });
    // The same markup as a Count that followed the label among the children.
    expect(chip.firstElementChild!.innerHTML).toMatch(/^Open <span[^>]*>3<\/span>$/);
    for (const none of [undefined, null, false] as const) {
      rerender(<Chip count={none}>Open</Chip>);
      expect(chip.firstElementChild!.innerHTML).toBe("Open");
    }
  });
});

describe("ChipGroup (D206)", () => {
  it("one value: another chip replaces it, and the same one clears it", async () => {
    const onValueChange = vi.fn();
    render(<ChipGroup aria-label="Status" defaultValue="open" onValueChange={onValueChange}>{chips}</ChipGroup>);
    expect(screen.getByRole("group", { name: "Status" })).toBeInTheDocument();
    expect(on()).toEqual(["Open"]);
    await userEvent.click(chip("Paid"));
    expect(on()).toEqual(["Paid"]);
    expect(onValueChange).toHaveBeenLastCalledWith("paid");
    await userEvent.click(chip("Paid"));
    expect(screen.queryAllByRole("button", { pressed: true })).toEqual([]);
    expect(onValueChange).toHaveBeenLastCalledWith(null);
  });

  it("multiple: a list, new ones at the end, and a value no chip shows is kept", async () => {
    const onValueChange = vi.fn();
    render(<ChipGroup aria-label="Status" multiple defaultValue={["void", "paid"]} onValueChange={onValueChange}>{chips}</ChipGroup>);
    await userEvent.click(chip("Open"));
    expect(onValueChange).toHaveBeenLastCalledWith(["void", "paid", "open"]);
    await userEvent.click(chip("Paid"));
    expect(onValueChange).toHaveBeenLastCalledWith(["void", "open"]);
    expect(on()).toEqual(["Open"]);
  });

  it("controlled: shows what it is given, and null is none", async () => {
    function Example() {
      const [value, setValue] = useState<string | null>(null);
      return <><ChipGroup aria-label="Status" value={value} onValueChange={(v) => setValue(v === "late" ? null : v)}>{chips}</ChipGroup><output>{String(value)}</output></>;
    }
    render(<Example />);
    await userEvent.click(chip("Open"));
    expect(on()).toEqual(["Open"]);
    await userEvent.click(chip("Late"));
    expect(screen.getByRole("status")).toHaveTextContent("null");
    expect(screen.queryAllByRole("button", { pressed: true })).toEqual([]);
  });

  it("a chip also reports its own change, and one without a value keeps its own state", async () => {
    const own = vi.fn();
    const onValueChange = vi.fn();
    render(
      <ChipGroup aria-label="Status" onValueChange={onValueChange}>
        <Chip value="open" onSelectedChange={own}>Open</Chip>
        <Chip>Mine</Chip>
      </ChipGroup>,
    );
    await userEvent.click(chip("Open"));
    expect(own).toHaveBeenCalledWith(true);
    onValueChange.mockClear();
    await userEvent.click(chip("Mine"));
    expect(onValueChange).not.toHaveBeenCalled();
    expect(on()).toEqual(["Open", "Mine"]);
  });

  it("disables and sizes every chip, and a chip's own size wins", () => {
    render(<ChipGroup aria-label="Status" disabled size={40}><Chip value="a">A</Chip><Chip value="b" size={24}>B</Chip></ChipGroup>);
    expect(chip("A")).toBeDisabled();
    expect(chip("A").className).toMatch(/size40/);
    expect(chip("B").className).toMatch(/size24/);
  });

  it("takes its name and description from a Field, whose label moves focus into it", async () => {
    render(<Field label="Status" description="Pick any."><ChipGroup multiple>{chips}</ChipGroup></Field>);
    const group = screen.getByRole("group", { name: "Status" });
    expect(group).toHaveAccessibleDescription("Pick any.");
    await userEvent.click(screen.getByText("Status"));
    expect(chip("Open")).toHaveFocus();
  });

  it("two presses before a render both count", async () => {
    const onValueChange = vi.fn();
    render(<ChipGroup aria-label="Status" multiple onValueChange={onValueChange}>{chips}</ChipGroup>);
    const { act } = await import("@testing-library/react");
    act(() => {
      chip("Open").click();
      chip("Paid").click();
    });
    expect(onValueChange).toHaveBeenLastCalledWith(["open", "paid"]);
  });
});
