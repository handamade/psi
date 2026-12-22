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
    expect(trigger()).toHaveAttribute("aria-disabled", "true");
    expect(trigger()).toHaveAttribute("aria-busy", "true");
    expect(trigger()).toHaveAttribute("aria-expanded", "false");
    await finish();
    expect(trigger()).toHaveAttribute("aria-disabled", "false");
    expect(trigger()).toHaveAttribute("aria-busy", "false");
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("keeps focus while the file is made, and starts no second export", async () => {
    const { onExport, trigger, choose, finish } = setup();
    await choose("CSV");
    // In a browser the closed menu gives focus back; jsdom has no popover.
    act(() => trigger().focus());
    expect(trigger()).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    expect(trigger()).toHaveAttribute("aria-expanded", "false");
    expect(onExport).toHaveBeenCalledTimes(1);
    await finish();
    expect(trigger()).toHaveFocus();
  });

  it("shows a refusal in the words it came with, and speaks it", async () => {
    const { trigger, choose, refuse } = setup();
    await choose("CSV");
    await refuse(new Error(REFUSED));
    expect(screen.getByRole("alert")).toHaveTextContent(REFUSED);
    expect(trigger()).toHaveAttribute("aria-disabled", "false");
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
