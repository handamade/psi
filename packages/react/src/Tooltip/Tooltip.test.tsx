import { describe, it, expect, vi, afterEach } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { render, screen, fireEvent, act, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createElement, StrictMode } from "react";
import { Combobox } from "../Combobox/Combobox.js";
import { Dialog } from "../Dialog/Dialog.js";
import { Menu } from "../Menu/Menu.js";
import { MenuItem } from "../Menu/MenuItem.js";
import { Tooltip } from "./Tooltip.js";
import type { TooltipProps } from "./Tooltip.js";

describe("Tooltip", () => {
  it("does not show tooltip content by default", () => {
    render(
      <Tooltip content="Help text">
        <button>Trigger</button>
      </Tooltip>,
    );
    expect(screen.queryByRole("tooltip")).toBeNull();
  });

  it("shows tooltip on focus and hides on blur", async () => {
    const user = userEvent.setup();
    render(
      <Tooltip content="Help text">
        <button>Trigger</button>
      </Tooltip>,
    );
    const trigger = screen.getByRole("button", { name: "Trigger" });

    await user.tab();
    expect(trigger).toHaveFocus();
    expect(screen.getByRole("tooltip")).toHaveTextContent("Help text");

    await user.tab();
    expect(screen.queryByRole("tooltip")).toBeNull();
  });

  it("sets aria-describedby on trigger when visible", async () => {
    const user = userEvent.setup();
    render(
      <Tooltip content="Descriptive text">
        <button>Trigger</button>
      </Tooltip>,
    );
    const trigger = screen.getByRole("button", { name: "Trigger" });

    expect(trigger).not.toHaveAttribute("aria-describedby");

    await user.tab();
    const tooltip = screen.getByRole("tooltip");
    expect(trigger).toHaveAttribute("aria-describedby", tooltip.id);
  });

  it("removes aria-describedby when hidden", async () => {
    const user = userEvent.setup();
    render(
      <Tooltip content="Text">
        <button>Trigger</button>
      </Tooltip>,
    );
    const trigger = screen.getByRole("button", { name: "Trigger" });

    await user.tab();
    expect(trigger).toHaveAttribute("aria-describedby");

    await user.tab();
    expect(trigger).not.toHaveAttribute("aria-describedby");
  });

  it("applies placement class", async () => {
    const user = userEvent.setup();
    render(
      <Tooltip content="Bottom tooltip" placement="bottom">
        <button>Trigger</button>
      </Tooltip>,
    );
    await user.tab();
    const tooltip = screen.getByRole("tooltip");
    expect(tooltip.className).toContain("bottom");
  });

  it("defaults to top placement", async () => {
    const user = userEvent.setup();
    render(
      <Tooltip content="Top tooltip">
        <button>Trigger</button>
      </Tooltip>,
    );
    await user.tab();
    const tooltip = screen.getByRole("tooltip");
    expect(tooltip.className).toContain("top");
  });

  it("preserves child event handlers", async () => {
    const user = userEvent.setup();
    let focused = false;
    render(
      <Tooltip content="Text">
        <button onFocus={() => { focused = true; }}>Trigger</button>
      </Tooltip>,
    );
    await user.tab();
    expect(focused).toBe(true);
  });

  it("closes on Escape while visible (WCAG 1.4.13)", async () => {
    const user = userEvent.setup();
    render(
      <Tooltip content="tip">
        <button>t</button>
      </Tooltip>,
    );
    await user.tab(); // focus shows immediately
    expect(await screen.findByRole("tooltip")).toBeInTheDocument();
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
  });

  it("delays open on hover but not on focus", () => {
    vi.useFakeTimers();
    try {
      const { container: hoverContainer } = render(
        <Tooltip content="tip">
          <button>hover-trigger</button>
        </Tooltip>,
      );
      const hoverScope = within(hoverContainer);
      const hoverTrigger = hoverScope.getByRole("button", {
        name: "hover-trigger",
      });

      fireEvent.mouseEnter(hoverTrigger);
      expect(hoverScope.queryByRole("tooltip")).not.toBeInTheDocument();

      act(() => {
        vi.advanceTimersByTime(100);
      });
      expect(hoverScope.queryByRole("tooltip")).not.toBeInTheDocument();

      act(() => {
        vi.advanceTimersByTime(50); // total 150ms
      });
      expect(hoverScope.getByRole("tooltip")).toHaveTextContent("tip");

      // Focus shows immediately, no delay, on a fresh render.
      const { container: focusContainer } = render(
        <Tooltip content="focus-tip">
          <button>focus-trigger</button>
        </Tooltip>,
      );
      const focusScope = within(focusContainer);
      const focusTrigger = focusScope.getByRole("button", {
        name: "focus-trigger",
      });
      act(() => {
        fireEvent.focus(focusTrigger);
      });
      expect(focusScope.getByRole("tooltip")).toHaveTextContent("focus-tip");
    } finally {
      vi.useRealTimers();
    }
  });
  describe("hoverable (WCAG 1.4.13, D105)", () => {
    const openByHover = (trigger: HTMLElement) => {
      fireEvent.mouseOver(trigger);
      act(() => {
        vi.advanceTimersByTime(150);
      });
    };

    it("stays open when the pointer moves from the trigger onto the bubble", () => {
      vi.useFakeTimers();
      try {
        render(
          <Tooltip content="tip">
            <button>t</button>
          </Tooltip>,
        );
        const trigger = screen.getByRole("button", { name: "t" });
        openByHover(trigger);
        const bubble = screen.getByRole("tooltip");
        fireEvent.mouseOut(trigger, { relatedTarget: bubble });
        fireEvent.mouseOver(bubble, { relatedTarget: trigger });
        act(() => {
          vi.advanceTimersByTime(500);
        });
        expect(screen.getByRole("tooltip")).toHaveTextContent("tip");
      } finally {
        vi.useRealTimers();
      }
    });

    it("closes when the pointer leaves the trigger and the bubble", () => {
      vi.useFakeTimers();
      try {
        render(
          <Tooltip content="tip">
            <button>t</button>
          </Tooltip>,
        );
        const trigger = screen.getByRole("button", { name: "t" });
        openByHover(trigger);
        const bubble = screen.getByRole("tooltip");
        fireEvent.mouseOut(trigger, { relatedTarget: bubble });
        fireEvent.mouseOver(bubble, { relatedTarget: trigger });
        fireEvent.mouseOut(bubble, { relatedTarget: document.body });
        expect(screen.queryByRole("tooltip")).toBeNull();
      } finally {
        vi.useRealTimers();
      }
    });

    it("still runs a child's own mouse handlers and opens on its hover", () => {
      vi.useFakeTimers();
      try {
        const onEnter = vi.fn();
        const onLeave = vi.fn();
        render(
          <Tooltip content="tip">
            <button onMouseEnter={onEnter} onMouseLeave={onLeave}>t</button>
          </Tooltip>,
        );
        const trigger = screen.getByRole("button", { name: "t" });
        openByHover(trigger);
        expect(onEnter).toHaveBeenCalledTimes(1);
        expect(screen.getByRole("tooltip")).toBeInTheDocument();
        fireEvent.mouseOut(trigger, { relatedTarget: document.body });
        expect(onLeave).toHaveBeenCalledTimes(1);
        expect(screen.queryByRole("tooltip")).toBeNull();
      } finally {
        vi.useRealTimers();
      }
    });

    it("bridges the gap with the popover's own edge, on whichever side it opens (D186)", () => {
      const css = readFileSync(join(import.meta.dirname, "tooltip.module.css"), "utf8");
      const box = /\.tooltip\s*\{([^}]*)\}/.exec(css)?.[1] ?? "";
      expect(box).not.toMatch(/pointer-events:\s*none/);
      expect(box).toMatch(/padding:\s*var\(--psi-space-4\)/);
      expect(box).toMatch(/margin:\s*0/);
    });
  });

  describe("the top layer (D186)", () => {
    it("is a manual popover inside the wrapper, shown while it is in the page", async () => {
      const user = userEvent.setup();
      const { container } = render(<Tooltip content="tip"><button>t</button></Tooltip>);
      await user.tab();
      const tip = screen.getByRole("tooltip");
      expect(tip).toHaveAttribute("popover", "manual");
      expect(tip).toHaveAttribute("data-open");
      expect(container.firstElementChild).toContainElement(tip);
    });

    it("works without the Popover API, as in a consumer's jsdom test", async () => {
      const { showPopover } = HTMLElement.prototype;
      // @ts-expect-error the API is missing there
      delete HTMLElement.prototype.showPopover;
      try {
        const user = userEvent.setup();
        render(<Tooltip content="tip"><button>t</button></Tooltip>);
        await user.tab();
        expect(screen.getByRole("tooltip")).toHaveTextContent("tip");
      } finally {
        HTMLElement.prototype.showPopover = showPopover;
      }
    });

    it("hides on a press outside it", async () => {
      const user = userEvent.setup();
      render(<Tooltip content="tip"><button>t</button></Tooltip>);
      await user.tab();
      fireEvent.pointerDown(screen.getByRole("tooltip"));
      expect(screen.getByRole("tooltip")).toBeInTheDocument();
      fireEvent.pointerDown(document.body);
      expect(screen.queryByRole("tooltip")).toBeNull();
    });
  });

  it.each(["top", "bottom", "left", "right", "start", "end"] as const)("takes placement %s", async (placement) => {
    const user = userEvent.setup();
    render(<Tooltip content="tip" placement={placement}><button>t</button></Tooltip>);
    await user.tab();
    expect(screen.getByRole("tooltip").className).toContain(placement);
  });

  describe("Escape (D186)", () => {
    it("closes only the tooltip inside a Dialog; the next one closes the Dialog", async () => {
      const user = userEvent.setup();
      const onClose = vi.fn();
      render(
        <Dialog open onClose={onClose} title="Rates">
          <Tooltip content="tip"><button>t</button></Tooltip>
        </Dialog>,
      );
      const trigger = screen.getByRole("button", { name: "t" });
      act(() => trigger.focus());
      expect(screen.getByRole("tooltip")).toBeInTheDocument();
      await user.keyboard("{Escape}");
      expect(screen.queryByRole("tooltip")).toBeNull();
      expect(onClose).not.toHaveBeenCalled();
      expect(trigger).toHaveFocus();
      await user.keyboard("{Escape}");
      expect(onClose).toHaveBeenCalledWith("esc");
    });

    it("does not come back from a hover that began before the key", () => {
      vi.useFakeTimers();
      try {
        render(<Tooltip content="tip"><button>t</button></Tooltip>);
        const trigger = screen.getByRole("button", { name: "t" });
        act(() => trigger.focus());
        fireEvent.mouseOver(trigger);
        fireEvent.keyDown(trigger, { key: "Escape" });
        act(() => { vi.advanceTimersByTime(500); });
        expect(screen.queryByRole("tooltip")).toBeNull();
      } finally {
        vi.useRealTimers();
      }
    });

    it("hides, and closes an open menu on the same key", () => {
      vi.useFakeTimers();
      try {
        const onClose = vi.fn();
        render(
          <Menu open onClose={onClose} trigger={<Tooltip content="More"><button>Actions</button></Tooltip>}>
            <MenuItem onSelect={() => {}}>Edit</MenuItem>
          </Menu>,
        );
        fireEvent.mouseOver(screen.getByRole("button", { name: "Actions" }));
        act(() => { vi.advanceTimersByTime(150); });
        expect(screen.getByRole("tooltip")).toBeInTheDocument();
        fireEvent.keyDown(screen.getByRole("menuitem", { hidden: true }), { key: "Escape" });
        expect(screen.queryByRole("tooltip")).toBeNull();
        expect(onClose).toHaveBeenCalledWith("esc");
      } finally {
        vi.useRealTimers();
      }
    });
  });

  describe("a Combobox and Escape (D186)", () => {
    const options = [{ value: "a", label: "Amsterdam" }, { value: "b", label: "Berlin" }];

    it("the one key hides the hint and closes the Combobox's list, and not the Dialog; the next closes the Dialog", async () => {
      const user = userEvent.setup();
      const onClose = vi.fn();
      render(
        <Dialog open onClose={onClose} title="City">
          <Tooltip content="tip"><button>t</button></Tooltip>
          <Combobox aria-label="City" options={options} />
        </Dialog>,
      );
      const input = screen.getByRole("combobox");
      act(() => input.focus());
      await user.keyboard("{ArrowDown}");
      expect(input).toHaveAttribute("aria-expanded", "true");
      await user.hover(screen.getByRole("button", { name: "t" }));
      expect(await screen.findByRole("tooltip")).toBeInTheDocument();
      await user.keyboard("{Escape}");
      expect(screen.queryByRole("tooltip")).toBeNull();
      expect(input).toHaveAttribute("aria-expanded", "false");
      expect(onClose).not.toHaveBeenCalled();
      await user.keyboard("{Escape}");
      expect(onClose).toHaveBeenCalledWith("esc");
    });

    it("leaves the list open when the caller's onKeyDown prevents that key", async () => {
      const user = userEvent.setup();
      render(
        <>
          <Tooltip content="tip"><button>t</button></Tooltip>
          <Combobox aria-label="City" options={options} onKeyDown={(e) => { if (e.key === "Escape") e.preventDefault(); }} />
        </>,
      );
      const input = screen.getByRole("combobox");
      act(() => input.focus());
      await user.keyboard("{ArrowDown}");
      await user.hover(screen.getByRole("button", { name: "t" }));
      expect(await screen.findByRole("tooltip")).toBeInTheDocument();
      await user.keyboard("{Escape}");
      expect(screen.queryByRole("tooltip")).toBeNull();
      expect(input).toHaveAttribute("aria-expanded", "true");
    });
  });

  it("goes when its trigger never comes into view, as when a window gets focus back (D186)", () => {
    vi.useFakeTimers();
    vi.stubGlobal("IntersectionObserver", class {
      constructor(callback: (entries: { isIntersecting: boolean }[]) => void) {
        setTimeout(() => callback([{ isIntersecting: false }]), 0);
      }
      observe() {}
      disconnect() {}
    });
    try {
      render(<Tooltip content="tip"><button>t</button></Tooltip>);
      act(() => screen.getByRole("button").focus());
      act(() => { vi.advanceTimersByTime(500); });
      expect(screen.getByRole("tooltip")).toBeInTheDocument();
      act(() => { vi.advanceTimersByTime(1000); });
      expect(screen.queryByRole("tooltip")).toBeNull();
    } finally {
      vi.useRealTimers();
      vi.unstubAllGlobals();
    }
  });

  it("goes when its trigger scrolls out of view, and then takes no Escape (D186)", async () => {
    let report: (entries: { isIntersecting: boolean }[]) => void = () => {};
    vi.stubGlobal("IntersectionObserver", class {
      constructor(callback: typeof report) { report = callback; }
      observe() {}
      disconnect() {}
    });
    try {
      const user = userEvent.setup();
      const onClose = vi.fn();
      render(<Dialog open onClose={onClose} title="Rates"><Tooltip content="tip"><button>t</button></Tooltip></Dialog>);
      act(() => screen.getByRole("button", { name: "t" }).focus());
      // A focused trigger may still be scrolling into view.
      act(() => report([{ isIntersecting: false }]));
      expect(screen.getByRole("tooltip")).toBeInTheDocument();
      act(() => report([{ isIntersecting: true }]));
      act(() => report([{ isIntersecting: false }]));
      expect(screen.queryByRole("tooltip")).toBeNull();
      await user.keyboard("{Escape}");
      expect(onClose).toHaveBeenCalledWith("esc");
    } finally {
      vi.unstubAllGlobals();
    }
  });

  // Chromium warns on every page whose stylesheet has the old word, also inside a
  // false @supports. A custom property is not read as a value.
  it("asks for the new word of position-visibility, and for the old one without writing it as a value (D227)", () => {
    const css = readFileSync(join(__dirname, "tooltip.module.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    expect(css).toMatch(/position-visibility:\s*anchor-visible;/);
    expect(css).not.toMatch(/position-visibility:\s*anchors-visible/);
    expect(css).toMatch(/--_psi-tooltip-visibility:\s*anchors-visible;\s*position-visibility:\s*var\(--_psi-tooltip-visibility\)/);
  });

  it.each(["Height", "Width"])("is focusable only when it scrolls (%s), so a click on it does not move focus into it (D186)", async (axis) => {
    const user = userEvent.setup();
    render(<Tooltip content="tip"><button>t</button></Tooltip>);
    await user.tab();
    expect(screen.getByText("tip")).not.toHaveAttribute("tabindex");
    await user.tab();
    vi.spyOn(Element.prototype, `scroll${axis}` as "scrollHeight", "get").mockReturnValue(200);
    vi.spyOn(Element.prototype, `client${axis}` as "clientHeight", "get").mockReturnValue(100);
    try {
      act(() => screen.getByRole("button").focus());
      expect(screen.getByText("tip")).toHaveAttribute("tabindex", "-1");
    } finally {
      vi.restoreAllMocks();
    }
  });

  describe("the trigger's ARIA (D186)", () => {
    it("adds its id to the trigger's own aria-describedby, and takes only its own away", async () => {
      const user = userEvent.setup();
      render(
        <>
          <Tooltip content="tip"><button aria-describedby="why">t</button></Tooltip>
          <p id="why">Because</p>
        </>,
      );
      const trigger = screen.getByRole("button", { name: "t" });
      expect(trigger).toHaveAttribute("aria-describedby", "why");
      await user.tab();
      expect(trigger).toHaveAttribute("aria-describedby", `why ${screen.getByRole("tooltip").id}`);
      expect(trigger).toHaveAccessibleDescription("Because tip");
      await user.keyboard("{Escape}");
      expect(trigger).toHaveAttribute("aria-describedby", "why");
    });

    it("leaves the trigger's own aria-haspopup and aria-expanded", async () => {
      const user = userEvent.setup();
      render(<Tooltip content="tip"><button aria-haspopup="dialog" aria-expanded={false}>t</button></Tooltip>);
      await user.tab();
      expect(screen.getByRole("button")).toHaveAttribute("aria-haspopup", "dialog");
      expect(screen.getByRole("button")).toHaveAttribute("aria-expanded", "false");
    });

    it("hands a Menu's aria-haspopup, aria-expanded and aria-controls to the menu's trigger", () => {
      const menu = (open: boolean) => (
        <Menu open={open} onClose={() => {}} trigger={<Tooltip content="More"><button>Actions</button></Tooltip>}>
          <MenuItem onSelect={() => {}}>Edit</MenuItem>
        </Menu>
      );
      const { rerender } = render(menu(false));
      const trigger = screen.getByRole("button", { name: "Actions" });
      expect(trigger).toHaveAttribute("aria-haspopup", "menu");
      expect(trigger).toHaveAttribute("aria-expanded", "false");
      rerender(menu(true));
      expect(trigger).toHaveAttribute("aria-expanded", "true");
      expect(trigger).toHaveAttribute("aria-controls", screen.getByRole("menu", { hidden: true }).id);
    });

    it("passes nothing but aria-* on", () => {
      render(createElement(Tooltip, { content: "tip", title: "no", "aria-label": "Named", children: <button>t</button> } as TooltipProps));
      expect(screen.getByRole("button", { name: "Named" })).not.toHaveAttribute("title");
    });
  });
});

describe("Tooltip: from one hint to the next, and out of the page (D231)", () => {
  /** jsdom has no Web Animations: a transition of the hint that this test ends. */
  function fading() {
    let end = () => {};
    const finished = new Promise<void>((resolve) => (end = resolve));
    const proto = HTMLElement.prototype as { getAnimations?: () => Animation[] };
    proto.getAnimations = () => [{ finished } as unknown as Animation];
    return { end: async () => act(async () => end()), restore: () => delete proto.getAnimations };
  }
  const two = (
    <>
      <Tooltip content="One"><button>1</button></Tooltip>
      <Tooltip content="Two"><button>2</button></Tooltip>
    </>
  );
  const hint = (text: string) => screen.queryByText(text)?.closest('[role="tooltip"]') ?? null;
  const wait = (ms: number) => vi.spyOn(performance, "now").mockReturnValue(performance.now() + ms);

  afterEach(() => vi.restoreAllMocks());

  it("stays until it has faded, and describes nothing meanwhile", async () => {
    const motion = fading();
    render(two);
    const one = screen.getByRole("button", { name: "1" });
    fireEvent.focus(one);
    expect(one.getAttribute("aria-describedby")).toBeTruthy();
    fireEvent.blur(one);
    expect(hint("One")).not.toBeNull();
    expect(one.hasAttribute("aria-describedby")).toBe(false);
    await motion.end();
    expect(hint("One")).toBeNull();
    motion.restore();
  });

  it("comes back when its trigger does while it fades, and stays", async () => {
    const motion = fading();
    render(two);
    const one = screen.getByRole("button", { name: "1" });
    fireEvent.focus(one);
    fireEvent.blur(one);
    const before = hint("One");
    fireEvent.focus(one);
    await motion.end();
    expect(hint("One")).toBe(before);
    expect(before!.hasAttribute("data-psi-quick")).toBe(false);
    motion.restore();
  });

  it("goes at once when the next one opens, which is not played again; after a pause it is", () => {
    const motion = fading();
    render(two);
    wait(1000);
    const [one, other] = screen.getAllByRole("button");
    fireEvent.focus(one);
    expect(hint("One")!.hasAttribute("data-psi-quick")).toBe(false);
    fireEvent.blur(one);
    fireEvent.focus(other);
    expect(hint("One")).toBeNull();
    expect(hint("Two")!.hasAttribute("data-psi-quick")).toBe(true);
    fireEvent.blur(other);
    wait(500);
    fireEvent.focus(one);
    expect(hint("One")!.hasAttribute("data-psi-quick")).toBe(false);
    motion.restore();
  });

  it("goes at once too when a key moves the focus to the next one in one step", () => {
    const motion = fading();
    render(
      <div onKeyDown={() => screen.getByRole("button", { name: "2" }).focus()}>{two}</div>,
    );
    wait(1000);
    const one = screen.getByRole("button", { name: "1" });
    act(() => one.focus());
    fireEvent.keyDown(one, { key: "ArrowRight" });
    expect(hint("Two")!.hasAttribute("data-psi-quick")).toBe(true);
    expect(hint("One")).toBeNull();
    motion.restore();
  });

  it("StrictMode, which runs effects twice, does not count as a hint before it", () => {
    render(<StrictMode>{two}</StrictMode>);
    wait(1000);
    fireEvent.focus(screen.getByRole("button", { name: "1" }));
    expect(hint("One")!.hasAttribute("data-psi-quick")).toBe(false);
  });
});
