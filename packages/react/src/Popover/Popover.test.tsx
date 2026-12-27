import { afterEach, describe, expect, it, vi } from "vitest";
import { createRef, useRef, useState } from "react";
import type { ReactNode } from "react";
import { createPortal } from "react-dom";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Popover } from "./Popover.js";
import type { PopoverProps } from "./Popover.js";
import { Button } from "../Button/Button.js";
import { Combobox } from "../Combobox/Combobox.js";
import { Dialog } from "../Dialog/Dialog.js";
import { Menu } from "../Menu/Menu.js";
import { MenuItem } from "../Menu/MenuItem.js";
import { Radio } from "../RadioGroup/Radio.js";
import { RadioGroup } from "../RadioGroup/RadioGroup.js";
import { Tooltip } from "../Tooltip/Tooltip.js";

// A real press outside, the top layer, light dismiss of a Menu inside, scrolling
// and placement are apps/storybook/vr/popover.interaction.spec.ts's.
afterEach(() => vi.restoreAllMocks());

type Rest = Partial<Omit<PopoverProps, "trigger" | "open">>;

const trigger = () => screen.getByRole("button", { name: "Filters" });
const panel = () => screen.queryByRole("dialog", { name: "Filters" });
const element = () => document.querySelector<HTMLElement>("[data-psi-popover]")!;

function Free({ children = <input aria-label="Name" />, ...rest }: Rest & { open?: boolean }) {
  return (
    <>
      <Popover aria-label="Filters" trigger={<Button>Filters</Button>} {...rest}>
        {children}
      </Popover>
      <input aria-label="After" />
    </>
  );
}

/** Controlled as Menu is: the trigger's onClick opens it. */
function Held({
  children = <input aria-label="Name" />,
  onClose,
  press = "toggle",
  ...rest
}: Rest & { press?: "toggle" | "update" | "open" }) {
  const [open, setOpen] = useState(false);
  const click = { toggle: () => setOpen(!open), update: () => setOpen((o) => !o), open: () => setOpen(true) }[press];
  return (
    <>
      <Popover
        aria-label="Filters"
        open={open}
        onClose={(reason) => {
          onClose?.(reason);
          setOpen(false);
        }}
        trigger={<Button onClick={click}>Filters</Button>}
        {...rest}
      >
        {children}
        <button type="button" onClick={() => setOpen(false)}>
          Apply
        </button>
      </Popover>
      <input aria-label="After" />
    </>
  );
}

describe("Popover: open and close (D198)", () => {
  it("opens from its trigger and closes on a second press, by itself", async () => {
    const onClose = vi.fn();
    render(<Free onClose={onClose} />);
    expect(panel()).toBeNull();
    await userEvent.click(trigger());
    expect(panel()).toBeVisible();
    expect(onClose).not.toHaveBeenCalled();
    await userEvent.click(trigger());
    expect(panel()).toBeNull();
    expect(onClose.mock.calls).toEqual([["trigger"]]);
  });

  it.each(["toggle", "update", "open"] as const)("controlled, a press on the trigger closes it when its onClick is %s", async (press) => {
    const onClose = vi.fn();
    render(<Held press={press} onClose={onClose} />);
    await userEvent.click(trigger());
    expect(panel()).toBeVisible();
    await userEvent.click(trigger());
    expect(panel()).toBeNull();
    expect(onClose.mock.calls).toEqual([["trigger"]]);
  });

  it("controlled, only reports: it stays open until `open` changes", async () => {
    const onClose = vi.fn();
    render(<Free open onClose={onClose} />);
    await userEvent.keyboard("{Escape}");
    await userEvent.click(screen.getByLabelText("After"));
    await userEvent.click(trigger());
    expect(onClose.mock.calls).toEqual([["esc"], ["outside"], ["trigger"]]);
    expect(panel()).toBeVisible();
  });

  it("starts open with defaultOpen", () => {
    render(<Free defaultOpen />);
    expect(panel()).toBeVisible();
    expect(screen.getByLabelText("Name")).toHaveFocus();
  });

  it("a press inside does not close it; one outside does, and is not cancelled", () => {
    const onClose = vi.fn();
    render(<Free defaultOpen onClose={onClose} />);
    fireEvent.pointerDown(screen.getByLabelText("Name"));
    expect(onClose).not.toHaveBeenCalled();
    expect(fireEvent.pointerDown(screen.getByLabelText("After"))).toBe(true);
    expect(onClose.mock.calls).toEqual([["outside"]]);
    expect(panel()).toBeNull();
  });

  it("a trigger whose press is blocked opens nothing", async () => {
    render(
      <Popover aria-label="Filters" trigger={<Button aria-disabled="true">Filters</Button>}>
        x
      </Popover>,
    );
    await userEvent.click(trigger());
    expect(panel()).toBeNull();
  });

  it("a trigger whose onClick prevents the default opens nothing", async () => {
    render(
      <Popover aria-label="Filters" trigger={<Button onClick={(e) => e.preventDefault()}>Filters</Button>}>
        x
      </Popover>,
    );
    await userEvent.click(trigger());
    expect(panel()).toBeNull();
  });

  it("keeps its content while closed", async () => {
    render(<Free />);
    await userEvent.click(trigger());
    await userEvent.type(screen.getByLabelText("Name"), "Ada");
    await userEvent.keyboard("{Escape}");
    await userEvent.click(trigger());
    expect(screen.getByLabelText("Name")).toHaveValue("Ada");
  });
});

describe("Popover: the keyboard (D198)", () => {
  it("Escape inside closes it, is prevented, and says why", async () => {
    const onClose = vi.fn();
    render(<Free defaultOpen onClose={onClose} />);
    expect(fireEvent.keyDown(screen.getByLabelText("Name"), { key: "Escape" })).toBe(false);
    expect(onClose.mock.calls).toEqual([["esc"]]);
  });

  it("Escape on the trigger, elsewhere, and with focus nowhere closes it too", () => {
    const onClose = vi.fn();
    render(<Free open onClose={onClose} />);
    for (const el of [trigger(), screen.getByLabelText("After"), document.body]) {
      act(() => (el === document.body ? (document.activeElement as HTMLElement).blur() : el.focus()));
      expect(fireEvent.keyDown(el, { key: "Escape" })).toBe(false);
    }
    expect(onClose.mock.calls).toEqual([["esc"], ["esc"], ["esc"]]);
  });

  it("leaves alone an Escape that something inside took, that a caller prevented, or that ends a composition", () => {
    const onClose = vi.fn();
    render(
      <Free open onClose={onClose} onKeyDown={(e) => e.shiftKey && e.preventDefault()}>
        <input aria-label="Name" onKeyDown={(e) => e.altKey && e.preventDefault()} />
      </Free>,
    );
    const name = screen.getByLabelText("Name");
    fireEvent.keyDown(name, { key: "Escape", altKey: true });
    fireEvent.keyDown(name, { key: "Escape", shiftKey: true });
    fireEvent.keyDown(name, { key: "Escape", isComposing: true });
    // Safari's, after the composition (D227).
    for (const target of [name, document.body]) fireEvent.keyDown(target, { key: "Escape", keyCode: 229 });
    expect(onClose).not.toHaveBeenCalled();
  });

  it("does nothing on Escape while closed", () => {
    const onClose = vi.fn();
    render(<Free onClose={onClose} />);
    expect(fireEvent.keyDown(trigger(), { key: "Escape" })).toBe(true);
    expect(fireEvent.keyDown(document.body, { key: "Escape" })).toBe(true);
    expect(onClose).not.toHaveBeenCalled();
  });

  it("Tab goes from the trigger into it, and past the last control closes it without taking focus back", async () => {
    const onClose = vi.fn();
    render(<Held onClose={onClose} />);
    await userEvent.click(trigger());
    await userEvent.tab({ shift: true });
    expect(trigger()).toHaveFocus();
    await userEvent.tab();
    expect(screen.getByLabelText("Name")).toHaveFocus();
    await userEvent.tab();
    expect(screen.getByRole("button", { name: "Apply" })).toHaveFocus();
    expect(onClose).not.toHaveBeenCalled();
    await userEvent.tab();
    expect(onClose.mock.calls).toEqual([["tab"]]);
    expect(screen.getByLabelText("After")).toHaveFocus();
  });

  it("Shift Tab before the trigger closes it", async () => {
    const onClose = vi.fn();
    render(
      <>
        <input aria-label="Before" />
        <Free defaultOpen onClose={onClose} />
      </>,
    );
    await userEvent.tab({ shift: true });
    await userEvent.tab({ shift: true });
    expect(screen.getByLabelText("Before")).toHaveFocus();
    expect(onClose.mock.calls).toEqual([["tab"]]);
  });

  it("focus moved by code does not close it", () => {
    const onClose = vi.fn();
    render(<Free defaultOpen onClose={onClose} />);
    act(() => screen.getByLabelText("After").focus());
    expect(onClose).not.toHaveBeenCalled();
  });
});

describe("Popover: focus (D147, D152, D198)", () => {
  it("goes to the first control that takes it", async () => {
    render(
      <Free>
        <button type="button" disabled>
          Off
        </button>
        <span tabIndex={-1}>Not a stop</span>
        <a href="#more">More</a>
      </Free>,
    );
    await userEvent.click(trigger());
    expect(screen.getByRole("link", { name: "More" })).toHaveFocus();
  });

  it("goes to the chosen radio, as Tab does, not to the first", async () => {
    render(
      <Free>
        <RadioGroup aria-label="Colour" defaultValue="b">
          <Radio value="a">Red</Radio>
          <Radio value="b">Blue</Radio>
        </RadioGroup>
      </Free>,
    );
    await userEvent.click(trigger());
    expect(screen.getByRole("radio", { name: "Blue" })).toHaveFocus();
  });

  it("goes to the panel when nothing in it takes focus", async () => {
    render(<Free>Only text</Free>);
    await userEvent.click(trigger());
    expect(panel()).toHaveFocus();
  });

  it("goes to initialFocus, a ref or a function", async () => {
    function Ref() {
      const ref = useRef<HTMLInputElement>(null);
      return (
        <Free initialFocus={ref}>
          <input aria-label="One" />
          <input aria-label="Two" ref={ref} />
        </Free>
      );
    }
    const { unmount } = render(<Ref />);
    await userEvent.click(trigger());
    expect(screen.getByLabelText("Two")).toHaveFocus();
    unmount();
    render(
      <Free initialFocus={() => element()}>
        <input aria-label="One" />
      </Free>,
    );
    await userEvent.click(trigger());
    expect(panel()).toHaveFocus();
  });

  it.each([
    ["Escape", () => userEvent.keyboard("{Escape}")],
    ["a button inside", () => userEvent.click(screen.getByRole("button", { name: "Apply" }))],
    ["the trigger", () => userEvent.click(trigger())],
  ])("returns to the trigger after %s, and says so", async (_, close) => {
    const onFocusReturn = vi.fn();
    render(<Held onFocusReturn={onFocusReturn} />);
    await userEvent.click(trigger());
    await close();
    expect(panel()).toBeNull();
    expect(trigger()).toHaveFocus();
    for (const [event] of onFocusReturn.mock.calls) {
      expect(event.reason).toBe("close");
      expect(event.target).toBe(trigger());
    }
  });

  it("returns to the trigger when a press on it left focus nowhere, as Safari does", () => {
    render(<Held />);
    fireEvent.click(trigger());
    act(() => (document.activeElement as HTMLElement).blur());
    fireEvent.click(trigger());
    expect(panel()).toBeNull();
    expect(trigger()).toHaveFocus();
  });

  it("returns to the trigger when a press on it left focus on what is around it, as Safari does in a Dialog (D218)", () => {
    const onFocusReturn = vi.fn();
    render(
      <div tabIndex={-1} data-testid="around">
        <Held onFocusReturn={onFocusReturn} />
      </div>,
    );
    fireEvent.click(trigger());
    act(() => screen.getByTestId("around").focus());
    fireEvent.click(trigger());
    expect(panel()).toBeNull();
    expect(trigger()).toHaveFocus();
    expect(onFocusReturn).toHaveBeenCalledTimes(1);
    expect(onFocusReturn.mock.calls[0][0].reason).toBe("close");
    expect(onFocusReturn.mock.calls[0][0].target).toBe(trigger());
  });

  it("leaves focus on what is around the trigger when the app's own click handler put it there (D218)", () => {
    const outer = createRef<HTMLDivElement>();
    render(
      <div tabIndex={-1} ref={outer}>
        <Popover aria-label="Filters" trigger={<button onClick={() => outer.current!.focus()}>Open</button>} defaultOpen>
          <input aria-label="Name" />
        </Popover>
      </div>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Open" }));
    expect(outer.current).toHaveFocus();
  });

  it("then leaves focus where the app put it, though that is around the trigger too (D218)", () => {
    render(
      <div tabIndex={-1} data-testid="outer">
        <div tabIndex={-1} data-testid="around">
          <Held onFocusReturn={() => screen.getByTestId("outer").focus()} />
        </div>
      </div>,
    );
    fireEvent.click(trigger());
    act(() => screen.getByTestId("around").focus());
    fireEvent.click(trigger());
    expect(screen.getByTestId("outer")).toHaveFocus();
  });

  it("does not return after a press outside", () => {
    const onFocusReturn = vi.fn();
    render(<Held onFocusReturn={onFocusReturn} />);
    fireEvent.click(trigger());
    fireEvent.pointerDown(screen.getByLabelText("After"));
    expect(panel()).toBeNull();
    expect(onFocusReturn).not.toHaveBeenCalled();
    expect(trigger()).not.toHaveFocus();
  });

  it("a press outside that the app declined does not spoil a later return", async () => {
    function Declines() {
      const [open, setOpen] = useState(true);
      return (
        <Free open={open} onClose={(reason) => reason === "esc" && setOpen(false)}>
          <input aria-label="Name" />
        </Free>
      );
    }
    render(<Declines />);
    fireEvent.pointerDown(screen.getByLabelText("After"));
    expect(panel()).toBeVisible();
    await userEvent.keyboard("{Escape}");
    expect(trigger()).toHaveFocus();
  });

  it("nor does a declined press that then closes it from a popup elsewhere", async () => {
    function Portals() {
      const [open, setOpen] = useState(true);
      return (
        <Free open={open} onClose={() => {}}>
          <input aria-label="Name" />
          {createPortal(
            <button type="button" onMouseDown={(event) => event.preventDefault()} onClick={() => setOpen(false)}>
              Pick
            </button>,
            document.body,
          )}
        </Free>
      );
    }
    render(<Portals />);
    await userEvent.click(screen.getByRole("button", { name: "Pick" }));
    expect(panel()).toBeNull();
    expect(trigger()).toHaveFocus();
  });

  it("lets the handler take over or decline", async () => {
    const { unmount } = render(<Held onFocusReturn={() => screen.getByLabelText("After").focus()} />);
    await userEvent.click(trigger());
    await userEvent.keyboard("{Escape}");
    expect(screen.getByLabelText("After")).toHaveFocus();
    unmount();
    render(<Held onFocusReturn={(event) => event.preventDefault()} />);
    await userEvent.click(trigger());
    await userEvent.keyboard("{Escape}");
    expect(trigger()).not.toHaveFocus();
  });

  /** "Clear" goes with what it clears; `closes` also closes the popover. */
  function Clearing({ closes = false, onFocusReturn }: { closes?: boolean; onFocusReturn?: PopoverProps["onFocusReturn"] }) {
    const [open, setOpen] = useState(true);
    const [set, setSet] = useState(true);
    return (
      <Free open={open} onClose={() => setOpen(false)} onFocusReturn={onFocusReturn}>
        {set && (
          <button
            type="button"
            onClick={() => {
              setSet(false);
              if (closes) setOpen(false);
            }}
          >
            Clear
          </button>
        )}
        <input aria-label="Name" />
      </Free>
    );
  }

  it("rescues focus to the panel when the focused control goes, and says so", async () => {
    const onFocusReturn = vi.fn();
    render(<Clearing onFocusReturn={onFocusReturn} />);
    await userEvent.click(screen.getByRole("button", { name: "Clear" }));
    await waitFor(() => expect(panel()).toHaveFocus());
    expect(onFocusReturn.mock.calls[0][0].reason).toBe("rescue");
    expect(onFocusReturn.mock.calls[0][0].target).toBe(element());
  });

  it("returns to the trigger when the control that closed it went in the same update", async () => {
    render(<Clearing closes />);
    await userEvent.click(screen.getByRole("button", { name: "Clear" }));
    expect(panel()).toBeNull();
    expect(trigger()).toHaveFocus();
  });

  it("inside a Dialog, the popover rescues before the dialog", async () => {
    render(
      <Dialog open onClose={() => {}} title="Export">
        <Clearing />
      </Dialog>,
    );
    act(() => screen.getByRole("button", { name: "Clear" }).focus());
    await userEvent.click(screen.getByRole("button", { name: "Clear" }));
    await waitFor(() => expect(panel()).toHaveFocus());
    await new Promise((resolve) => setTimeout(resolve, 60));
    expect(panel()).toHaveFocus();
  });
});

describe("Popover: names and ARIA (D198)", () => {
  it("the trigger says it opens a dialog, which one, and whether it is open", async () => {
    render(<Free id="filters" />);
    expect(trigger()).toHaveAttribute("aria-haspopup", "dialog");
    expect(trigger()).toHaveAttribute("aria-controls", "filters");
    expect(trigger()).toHaveAttribute("aria-expanded", "false");
    await userEvent.click(trigger());
    expect(trigger()).toHaveAttribute("aria-expanded", "true");
    expect(panel()).toHaveAttribute("id", "filters");
    expect(panel()).not.toHaveAttribute("aria-modal");
  });

  it("warns once without a name, and not with one", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { rerender } = render(<Popover trigger={<Button>Go</Button>}>x</Popover>);
    rerender(<Popover trigger={<Button>Go</Button>}>y</Popover>);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0][0]).toMatch(/Popover: no accessible name/);
    warn.mockClear();
    render(<Popover aria-labelledby="t" trigger={<Button>Go</Button>}>x</Popover>);
    render(<Free />);
    expect(warn).not.toHaveBeenCalled();
  });

  it("warns about a trigger that is not one element, and renders it", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    render(<Popover aria-label="x" trigger={"Text" as never}>x</Popover>);
    expect(warn.mock.calls[0][0]).toMatch(/`trigger` must be a single React element/);
    expect(screen.getByText("Text")).toBeInTheDocument();
  });

  it("gives the panel the caller's ref, class, style and attributes", () => {
    const ref = createRef<HTMLDivElement>();
    render(<Free ref={ref} className="mine" style={{ color: "red" }} data-testid="p" width={320} />);
    expect(ref.current).toBe(element());
    expect(element()).toHaveClass("mine");
    expect(element()).toHaveAttribute("data-testid", "p");
    expect(element()).toHaveAttribute("data-width", "320");
    expect(element().style.color).toBe("red");
  });

  it("without the Popover API, shows its content only while open", async () => {
    const proto = HTMLElement.prototype;
    const { showPopover, hidePopover } = proto;
    // @ts-expect-error a DOM without it
    delete proto.showPopover;
    // @ts-expect-error a DOM without it
    delete proto.hidePopover;
    try {
      render(<Free />);
      expect(panel()).toBeNull();
      await userEvent.click(trigger());
      expect(panel()).toBeVisible();
      expect(screen.getByLabelText("Name")).toHaveFocus();
      await userEvent.keyboard("{Escape}");
      expect(panel()).toBeNull();
      expect(trigger()).toHaveFocus();
    } finally {
      Object.assign(proto, { showPopover, hidePopover });
    }
  });
});

describe("Popover: with other parts (D198)", () => {
  const Nested = ({ children }: { children: ReactNode }) => <Free defaultOpen>{children}</Free>;

  it("a Tooltip on the trigger keeps the trigger's ARIA; a press on its hint does not toggle", async () => {
    render(
      <Popover aria-label="Filters" trigger={<Tooltip content="Narrow the list"><Button>Filters</Button></Tooltip>}>
        <input aria-label="Name" />
      </Popover>,
    );
    expect(trigger()).toHaveAttribute("aria-haspopup", "dialog");
    act(() => trigger().focus());
    fireEvent.click(screen.getByText("Narrow the list"));
    expect(panel()).toBeNull();
    await userEvent.click(trigger());
    expect(panel()).toBeVisible();
  });

  it("the first Escape closes a Menu, a list or a hint inside, and the next closes the popover", async () => {
    function WithMenu() {
      const [open, setOpen] = useState(false);
      return (
        <Menu open={open} onClose={() => setOpen(false)} trigger={<Button onClick={() => setOpen(true)}>More</Button>}>
          <MenuItem onSelect={() => {}}>Edit</MenuItem>
        </Menu>
      );
    }
    const cases: [ReactNode, () => Promise<void> | void][] = [
      [<WithMenu key="m" />, () => userEvent.click(screen.getByRole("button", { name: "More" }))],
      [
        <Combobox key="c" aria-label="City" options={[{ value: "b", label: "Berlin" }]} />,
        () => userEvent.keyboard("{ArrowDown}"),
      ],
      [<Tooltip key="t" content="Hint"><Button>Hinted</Button></Tooltip>, () => {}],
      [
        <Popover key="p" aria-label="Inner" defaultOpen trigger={<Button>In</Button>}>
          <input aria-label="Deep" />
        </Popover>,
        () => act(() => screen.getByLabelText("Deep").focus()),
      ],
    ];
    for (const [content, open] of cases) {
      const { unmount } = render(<Nested>{content}</Nested>);
      await open();
      await userEvent.keyboard("{Escape}");
      expect(panel()).toBeVisible();
      await userEvent.keyboard("{Escape}");
      expect(panel()).toBeNull();
      unmount();
    }
  });

  it("with focus nowhere, Escape closes the inner of two popovers", () => {
    render(
      <Nested>
        <Popover aria-label="Inner" defaultOpen trigger={<Button>In</Button>}>
          x
        </Popover>
      </Nested>,
    );
    act(() => (document.activeElement as HTMLElement).blur());
    fireEvent.keyDown(document.body, { key: "Escape" });
    expect(screen.queryByRole("dialog", { name: "Inner" })).toBeNull();
    expect(panel()).toBeVisible();
  });

  it("in a Dialog, Escape closes the popover first, also with focus nowhere", async () => {
    const onClose = vi.fn();
    render(
      <Dialog open onClose={onClose} title="Export">
        <Free />
      </Dialog>,
    );
    for (const lost of [false, true]) {
      await userEvent.click(trigger());
      if (lost) act(() => (document.activeElement as HTMLElement).blur());
      await userEvent.keyboard("{Escape}");
      expect(panel()).toBeNull();
      expect(onClose).not.toHaveBeenCalled();
    }
    act(() => trigger().focus());
    await userEvent.keyboard("{Escape}");
    expect(onClose.mock.calls).toEqual([["esc"]]);
  });

  it("in a Dialog, Escape from another control of the Dialog closes the popover first", async () => {
    const onClose = vi.fn();
    const onEscape = vi.fn();
    render(
      <Dialog open onClose={onClose} title="Export">
        <Free defaultOpen onClose={onEscape} />
      </Dialog>,
    );
    act(() => screen.getByLabelText("After").focus());
    await userEvent.keyboard("{Escape}");
    expect(onEscape.mock.calls).toEqual([["esc"]]);
    expect(onClose).not.toHaveBeenCalled();
    await userEvent.keyboard("{Escape}");
    expect(onClose.mock.calls).toEqual([["esc"]]);
  });

  it("Tab in a Dialog that its content portals out leaves it open", async () => {
    const onClose = vi.fn();
    render(
      <Free defaultOpen onClose={onClose}>
        {createPortal(
          <Dialog open onClose={() => {}} title="Sure?">
            <input aria-label="One" />
            <input aria-label="Two" />
          </Dialog>,
          document.body,
        )}
      </Free>,
    );
    act(() => screen.getByLabelText("One").focus());
    await userEvent.tab();
    expect(screen.getByLabelText("Two")).toHaveFocus();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("warns when it closes around an open Dialog", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const inside = (
      <Dialog open onClose={() => {}} title="Sure?">
        Yes
      </Dialog>
    );
    const { rerender } = render(<Free open>{inside}</Free>);
    expect(warn).not.toHaveBeenCalled();
    rerender(<Free open={false}>{inside}</Free>);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("closed around an open Dialog"));
  });

  it("a Dialog opened over it, elsewhere in the page, leaves it open", async () => {
    const onClose = vi.fn();
    render(
      <>
        <Free defaultOpen onClose={onClose} />
        <Dialog open onClose={() => {}} title="Sure?">
          <button type="button">Yes</button>
        </Dialog>
      </>,
    );
    fireEvent.pointerDown(screen.getByRole("button", { name: "Yes" }));
    fireEvent.keyDown(document.body, { key: "Escape" });
    expect(onClose).not.toHaveBeenCalled();
  });
});
