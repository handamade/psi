import { useState } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { FilterPopoverPattern, type ListFilters } from "./filter-popover.js";

function setup(initial: ListFilters = { payee: "", status: "" }) {
  const onApply = vi.fn();
  function Screen() {
    const [filters, setFilters] = useState(initial);
    return (
      <FilterPopoverPattern
        filters={filters}
        statuses={["Pending", "Paid"]}
        onApply={(next) => {
          onApply(next);
          setFilters(next);
        }}
      />
    );
  }
  render(<Screen />);
  return onApply;
}
const trigger = () => screen.getByRole("button", { name: /^Filters/ });
const payee = () => screen.getByRole("textbox", { name: "Payee" });
const panel = () => screen.queryByRole("dialog", { name: "Filters" });

describe("FilterPopoverPattern (D198)", () => {
  it("opens on its first field, and Enter there applies, closes and goes back to the button", async () => {
    const onApply = setup();
    await userEvent.click(trigger());
    expect(payee()).toHaveFocus();
    await userEvent.keyboard(" Acme {Enter}");
    expect(onApply.mock.calls).toEqual([[{ payee: "Acme", status: "" }]]);
    expect(panel()).toBeNull();
    expect(trigger()).toHaveFocus();
  });

  it("says on the button how many filters are in force, and nothing with none", async () => {
    setup();
    expect(trigger()).toHaveAccessibleName("Filters");
    await userEvent.click(trigger());
    await userEvent.type(payee(), "Acme");
    await userEvent.selectOptions(screen.getByRole("combobox", { name: "Status" }), "Paid");
    expect(trigger()).toHaveAccessibleName("Filters");
    await userEvent.click(screen.getByRole("button", { name: "Apply" }));
    expect(trigger()).toHaveAccessibleName("Filters 2 in force");
  });

  it("drops what was not applied, whichever way it closes", async () => {
    const onApply = setup({ payee: "Acme", status: "" });
    for (const close of [() => userEvent.keyboard("{Escape}"), () => userEvent.click(trigger())]) {
      await userEvent.click(trigger());
      await userEvent.type(payee(), " Corp");
      await close();
      expect(panel()).toBeNull();
      await userEvent.click(trigger());
      expect(payee()).toHaveValue("Acme");
      await userEvent.keyboard("{Escape}");
    }
    expect(onApply).not.toHaveBeenCalled();
  });

  it("Clear applies no filter and closes", async () => {
    const onApply = setup({ payee: "Acme", status: "Paid" });
    await userEvent.click(trigger());
    await userEvent.click(screen.getByRole("button", { name: "Clear" }));
    expect(onApply.mock.calls).toEqual([[{ payee: "", status: "" }]]);
    expect(panel()).toBeNull();
    expect(trigger()).toHaveAccessibleName("Filters");
  });
});
