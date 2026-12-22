import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ExportMenuPattern } from "./export-menu.js";

const REFUSED = "Too many rows to export. Narrow the filter.";

function setup() {
  const settle: Array<{ resolve: () => void; reject: (reason: unknown) => void }> = [];
  const onExport = vi.fn<(format: string) => Promise<void>>(
    () => new Promise((resolve, reject) => settle.push({ resolve, reject })),
  );
  render(<ExportMenuPattern formats={["CSV", "XLSX"]} onExport={onExport} />);
  const trigger = () => screen.getByRole("button", { name: "Export" });
  return {
    onExport,
    trigger,
    choose: async (format: string) => {
      await userEvent.click(trigger());
      await userEvent.click(screen.getByRole("menuitem", { name: format, hidden: true }));
    },
    finish: () => act(async () => settle.at(-1)!.resolve()),
    refuse: (reason: unknown) => act(async () => settle.at(-1)!.reject(reason)),
  };
}

describe("ExportMenuPattern (D169)", () => {
  it("offers each format and hands over the one chosen", async () => {
    const { onExport, trigger, choose } = setup();
    await userEvent.click(trigger());
    expect(screen.getAllByRole("menuitem", { hidden: true }).map((i) => i.textContent)).toEqual(["CSV", "XLSX"]);
    await userEvent.keyboard("{Escape}");
    await choose("XLSX");
    expect(onExport.mock.calls).toEqual([["XLSX"]]);
  });

  it("is disabled and busy, under the same name, while the file is made", async () => {
    const { trigger, choose, finish } = setup();
    await choose("CSV");
    expect(trigger()).toBeDisabled();
    expect(trigger()).toHaveAttribute("aria-busy", "true");
    expect(trigger()).toHaveAttribute("aria-expanded", "false");
    await finish();
    expect(trigger()).toBeEnabled();
    expect(trigger()).toHaveAttribute("aria-busy", "false");
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("gives focus back to the trigger, unless it has gone elsewhere", async () => {
    const { trigger, choose, finish } = setup();
    await choose("CSV");
    act(() => (document.activeElement as HTMLElement | null)?.blur());
    await finish();
    expect(trigger()).toHaveFocus();

    // Done before the closed menu let go of its item, as a quick export is.
    await choose("CSV");
    act(() => screen.getByRole("menuitem", { name: "CSV", hidden: true }).focus());
    await finish();
    expect(trigger()).toHaveFocus();

    const other = document.body.appendChild(document.createElement("button"));
    await choose("CSV");
    act(() => other.focus());
    await finish();
    expect(other).toHaveFocus();
    other.remove();
  });

  it("shows a refusal in the words it came with, and speaks it", async () => {
    const { trigger, choose, refuse } = setup();
    await choose("CSV");
    await refuse(new Error(REFUSED));
    expect(screen.getByRole("alert")).toHaveTextContent(REFUSED);
    expect(trigger()).toBeEnabled();
  });

  it("dismisses the refusal and returns to the trigger", async () => {
    const { trigger, choose, refuse } = setup();
    await choose("CSV");
    await refuse(REFUSED);
    await userEvent.click(screen.getByRole("button", { name: "Dismiss" }));
    expect(screen.queryByRole("alert")).toBeNull();
    expect(trigger()).toHaveFocus();
  });

  it("clears the refusal when the next export starts, so a second one is announced", async () => {
    const { choose, refuse } = setup();
    await choose("CSV");
    await refuse(new Error(REFUSED));
    const first = screen.getByRole("alert");
    await choose("CSV");
    expect(screen.queryByRole("alert")).toBeNull();
    await refuse(new Error(REFUSED));
    expect(screen.getByRole("alert")).not.toBe(first);
  });
});
