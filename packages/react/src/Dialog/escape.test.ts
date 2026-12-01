import { afterEach, describe, it, expect, vi } from "vitest";
import { hasOpenLightDismissPopover } from "./escape.js";

afterEach(() => vi.restoreAllMocks());

function dialogWith(popoverValue: string | null): HTMLDialogElement {
  const dialog = document.createElement("dialog");
  const pop = document.createElement("div");
  if (popoverValue !== null) pop.setAttribute("popover", popoverValue);
  dialog.append(pop);
  vi.spyOn(dialog, "querySelectorAll").mockImplementation(((sel: string) =>
    sel === ":popover-open" ? [pop] : []) as unknown as typeof dialog.querySelectorAll);
  return dialog;
}

describe("hasOpenLightDismissPopover (D152)", () => {
  it.each(["", "auto", "AUTO", "hint"])("counts popover=%j", (v) => {
    expect(hasOpenLightDismissPopover(dialogWith(v))).toBe(true);
  });

  it.each(["manual", "bogus"])("does not count popover=%j", (v) => {
    expect(hasOpenLightDismissPopover(dialogWith(v))).toBe(false);
  });

  it("is false where :popover-open is unknown", () => {
    const dialog = document.createElement("dialog");
    vi.spyOn(dialog, "querySelectorAll").mockImplementation(() => {
      throw new SyntaxError("unknown pseudo-class");
    });
    expect(hasOpenLightDismissPopover(dialog)).toBe(false);
  });
});
