import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { Combobox } from "../../Combobox/Combobox.js";
import { Menu } from "../../Menu/Menu.js";
import { MenuItem } from "../../Menu/MenuItem.js";
import { Popover } from "../../Popover/Popover.js";
import { Tooltip } from "../../Tooltip/Tooltip.js";

// Firefox keeps the first frame's style, `opacity: 0`, of a popup that is shown
// before it has its anchor.
const proto = HTMLElement.prototype as unknown as { showPopover?: () => void };
const original = proto.showPopover;
const shown: { popup: string; anchor: string }[] = [];

beforeEach(() => {
  shown.length = 0;
  proto.showPopover = function (this: HTMLElement) {
    const popup = this.style.getPropertyValue("position-anchor");
    const names = [...document.querySelectorAll<HTMLElement>("*")].map((el) => el.style.getPropertyValue("anchor-name"));
    shown.push({ popup, anchor: names.find((name) => name !== "" && name === popup) ?? "none" });
  };
});
afterEach(() => {
  if (original) proto.showPopover = original;
  else delete proto.showPopover;
  vi.useRealTimers();
});

const isAnchored = () => {
  expect(shown.length).toBeGreaterThan(0);
  expect(shown[0]!.popup).toMatch(/^--psi-/);
  expect(shown[0]!.anchor).toBe(shown[0]!.popup);
};

it("a Tooltip has its anchor when it is shown", () => {
  vi.useFakeTimers();
  render(<Tooltip content="Hint"><button>Rate</button></Tooltip>);
  fireEvent.focus(screen.getByRole("button"));
  act(() => void vi.runAllTimers());
  isAnchored();
});

it.each([
  ["Menu", <Menu open onClose={() => {}} trigger={<button>More</button>} aria-label="More"><MenuItem onSelect={() => {}}>Copy</MenuItem></Menu>],
  ["Popover", <Popover defaultOpen trigger={<button>Filters</button>} aria-label="Filters">Text</Popover>],
  ["Combobox", <Combobox open options={[{ value: "a", label: "A" }]} aria-label="City" />],
])("so has a %s that is open from the start", (_, open) => {
  render(open);
  isAnchored();
});
