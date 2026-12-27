import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ColumnSettingsPattern, type ColumnLayout } from "./column-settings.js";

const COLUMNS = [
  { id: "payee", label: "Payee" },
  { id: "status", label: "Status" },
  { id: "amount", label: "Amount" },
];

async function setup(layout: ColumnLayout[] | null = null) {
  const onLayoutChange = vi.fn();
  render(<ColumnSettingsPattern columns={COLUMNS} layout={layout} onLayoutChange={onLayoutChange} />);
  await userEvent.click(screen.getByRole("button", { name: "Columns" }));
  return { onLayoutChange };
}
const button = (name: string) => screen.getByRole("button", { name });
const order = () => screen.getAllByRole("listitem").map((row) => within(row).getByRole("checkbox").getAttribute("aria-label"));

describe("ColumnSettingsPattern (D169)", () => {
  it("lists every column in order, each with a named checkbox and two named moves", async () => {
    await setup();
    expect(screen.getByRole("dialog", { name: "Columns" })).toBeInTheDocument();
    expect(order()).toEqual(["Show Payee", "Show Status", "Show Amount"]);
    expect(screen.getAllByRole("checkbox").every((c) => (c as HTMLInputElement).checked)).toBe(true);
    expect(button("Move Payee up")).toBeDisabled();
    expect(button("Move Payee down")).toBeEnabled();
    expect(button("Move Amount down")).toBeDisabled();
  });

  it("hands over order and visibility, keeping a width and a pin it did not set", async () => {
    const { onLayoutChange } = await setup([
      { id: "payee", visible: true, width: 240, pinned: "start" },
      { id: "status", visible: false },
      { id: "amount", visible: true },
    ]);
    await userEvent.click(button("Move Payee down"));
    await userEvent.click(screen.getByRole("checkbox", { name: "Show Amount" }));
    await userEvent.click(button("Apply"));
    expect(onLayoutChange.mock.calls).toEqual([
      [[
        { id: "status", visible: false },
        { id: "payee", visible: true, width: 240, pinned: "start" },
        { id: "amount", visible: false },
      ]],
    ]);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("hands over null for the screen's default", async () => {
    const { onLayoutChange } = await setup([
      { id: "status", visible: true },
      { id: "payee", visible: false },
      { id: "amount", visible: true },
    ]);
    await userEvent.click(button("Default"));
    expect(order()).toEqual(["Show Payee", "Show Status", "Show Amount"]);
    expect(onLayoutChange).not.toHaveBeenCalled();
    await userEvent.click(button("Apply"));
    expect(onLayoutChange.mock.calls).toEqual([[null]]);
  });

  it("clears a width and a pin on Default", async () => {
    const { onLayoutChange } = await setup([
      { id: "payee", visible: true, width: 240, pinned: "start" },
      { id: "status", visible: true },
      { id: "amount", visible: true },
    ]);
    await userEvent.click(button("Default"));
    await userEvent.click(screen.getByRole("checkbox", { name: "Show Amount" }));
    await userEvent.click(button("Apply"));
    expect(onLayoutChange.mock.calls).toEqual([
      [[{ id: "payee", visible: true }, { id: "status", visible: true }, { id: "amount", visible: false }]],
    ]);
  });

  it("does not call a layout with a width the default", async () => {
    const layout: ColumnLayout[] = COLUMNS.map((c) => ({ id: c.id, visible: true }));
    layout[1].width = 120;
    const { onLayoutChange } = await setup(layout);
    await userEvent.click(button("Apply"));
    expect(onLayoutChange.mock.calls).toEqual([[layout]]);
  });

  it("starts from the screen's own widths and pins, and goes back to them (D222)", async () => {
    const own = [{ ...COLUMNS[0], width: 160, pinned: "start" as const }, { ...COLUMNS[1], width: 96 }, COLUMNS[2]];
    const onLayoutChange = vi.fn();
    render(<ColumnSettingsPattern columns={own} layout={null} onLayoutChange={onLayoutChange} />);
    await userEvent.click(button("Columns"));
    await userEvent.click(screen.getByRole("checkbox", { name: "Show Amount" }));
    await userEvent.click(button("Apply"));
    expect(onLayoutChange.mock.calls).toEqual([
      [[{ id: "payee", visible: true, width: 160, pinned: "start" }, { id: "status", visible: true, width: 96 }, { id: "amount", visible: false }]],
    ]);
    await userEvent.click(button("Columns"));
    await userEvent.click(button("Apply"));
    expect(onLayoutChange).toHaveBeenLastCalledWith(null);
  });

  it("disables Apply while every column is hidden", async () => {
    await setup();
    for (const box of screen.getAllByRole("checkbox")) await userEvent.click(box);
    expect(button("Apply")).toBeDisabled();
    await userEvent.click(screen.getByRole("checkbox", { name: "Show Status" }));
    expect(button("Apply")).toBeEnabled();
  });

  it("changes nothing on Cancel, and starts again from the layout next time", async () => {
    const { onLayoutChange } = await setup();
    await userEvent.click(button("Move Payee down"));
    await userEvent.click(button("Cancel"));
    expect(onLayoutChange).not.toHaveBeenCalled();
    await userEvent.click(button("Columns"));
    expect(order()).toEqual(["Show Payee", "Show Status", "Show Amount"]);
    expect(screen.getByRole("status")).toHaveTextContent("");
  });

  it("keeps focus on the moved row, and hands it to the other button at an edge", async () => {
    await setup();
    await userEvent.click(button("Move Amount up"));
    expect(button("Move Amount up")).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    expect(order()[0]).toBe("Show Amount");
    expect(button("Move Amount down")).toHaveFocus();
  });

  it("says where a moved column went, and leaves focus on a checkbox alone", async () => {
    await setup();
    await userEvent.click(button("Move Amount up"));
    expect(screen.getByRole("status")).toHaveTextContent("Amount, 2 of 3");
    await userEvent.click(screen.getByRole("checkbox", { name: "Show Payee" }));
    expect(screen.getByRole("checkbox", { name: "Show Payee" })).toHaveFocus();
  });
});
