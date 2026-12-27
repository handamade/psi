import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Split } from "./Split.js";
import { SplitPane } from "./SplitPane.js";

const handle = () => screen.getByRole("separator");

function Desk(props: Partial<React.ComponentProps<typeof Split>> & { collapse?: "first" | "second" }) {
  const { collapse, ...rest } = props;
  return (
    <Split orientation="horizontal" label="Resize orders and detail" {...rest}>
      <SplitPane label="Orders" minSize={20} collapsible={collapse === "first"}><button>In orders</button></SplitPane>
      <SplitPane label="Detail" minSize={30} collapsible={collapse === "second"}><button>In detail</button></SplitPane>
    </Split>
  );
}

afterEach(() => vi.restoreAllMocks());

describe("Split (D171)", () => {
  it("is a named separator that controls the first pane and reports its size", () => {
    render(<Desk defaultSize={55} />);
    const h = handle();
    expect(h).toHaveAccessibleName("Resize orders and detail");
    expect(h).toHaveAttribute("tabindex", "0");
    expect(h).toHaveAttribute("aria-orientation", "vertical");
    expect(h).toHaveAttribute("aria-valuenow", "55");
    expect(h).toHaveAttribute("aria-valuemin", "20");
    expect(h).toHaveAttribute("aria-valuemax", "70");
    expect(h).toHaveAttribute("aria-valuetext", "55%");
    expect(document.getElementById(h.getAttribute("aria-controls")!)).toBe(screen.getByRole("region", { name: "Orders" }));
    expect(screen.getByRole("region", { name: "Detail" })).toHaveAttribute("tabindex", "-1");
  });

  it("moves by 2, by 10 with Shift, and to the limits with Home and End", async () => {
    const onSizeChange = vi.fn();
    render(<Desk onSizeChange={onSizeChange} />);
    handle().focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(handle()).toHaveAttribute("aria-valuenow", "52");
    await userEvent.keyboard("{Shift>}{ArrowLeft}{/Shift}");
    expect(handle()).toHaveAttribute("aria-valuenow", "42");
    await userEvent.keyboard("{Home}");
    expect(handle()).toHaveAttribute("aria-valuenow", "20");
    await userEvent.keyboard("{End}");
    expect(handle()).toHaveAttribute("aria-valuenow", "70");
    expect(onSizeChange.mock.calls.map(([s]) => s)).toEqual([52, 42, 20, 70]);
  });

  it("uses Up and Down when vertical, and ignores keys across the split", async () => {
    render(<Desk orientation="vertical" />);
    expect(handle()).toHaveAttribute("aria-orientation", "horizontal");
    handle().focus();
    await userEvent.keyboard("{ArrowDown}{ArrowRight}");
    expect(handle()).toHaveAttribute("aria-valuenow", "52");
  });

  // jsdom resolves `direction` from the inline style the test sets on the root.
  // If this jsdom returns "" for it, stub getComputedStyle for the root instead.
  it("follows the screen in a right-to-left page", async () => {
    render(<Desk style={{ direction: "rtl" }} />);
    handle().focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(handle()).toHaveAttribute("aria-valuenow", "48");
  });

  it("is controlled by size and clamps a value outside the limits", async () => {
    function Controlled() {
      const [size, setSize] = useState(90);
      return <Desk size={size} onSizeChange={setSize} />;
    }
    render(<Controlled />);
    expect(handle()).toHaveAttribute("aria-valuenow", "70");
    handle().focus();
    await userEvent.keyboard("{ArrowLeft}");
    expect(handle()).toHaveAttribute("aria-valuenow", "68");
  });

  it("collapses with Enter and restores the last size", async () => {
    render(<Desk collapse="first" defaultSize={40} />);
    handle().focus();
    await userEvent.keyboard("{Enter}");
    expect(handle()).toHaveAttribute("aria-valuenow", "0");
    expect(handle()).toHaveAttribute("aria-valuetext", "Collapsed");
    expect(handle()).toHaveAttribute("aria-valuemin", "0");
    expect(screen.queryByRole("region", { name: "Orders" })).toBeNull();
    await userEvent.keyboard("{Enter}");
    expect(handle()).toHaveAttribute("aria-valuenow", "40");
  });

  it("hands focus to the handle when the app collapses the pane holding it", async () => {
    function Shut() {
      const [size, setSize] = useState(40);
      return (
        <>
          <button onClick={() => setSize(0)}>Shut</button>
          <Desk collapse="first" size={size} onSizeChange={setSize} />
        </>
      );
    }
    render(<Shut />);
    screen.getByRole("button", { name: "In orders" }).focus();
    expect(screen.getByRole("button", { name: "In orders" })).toHaveFocus();
    // A click moves focus to the button, so hold it in the pane with a
    // programmatic click: the app collapses the pane while focus is inside.
    act(() => screen.getByRole("button", { name: "Shut" }).click());
    expect(handle()).toHaveAttribute("aria-valuenow", "0");
    expect(handle()).toHaveFocus();
  });

  it("hands focus to the handle when a key collapses the pane holding it", () => {
    render(<Desk collapse="first" defaultSize={40} />);
    screen.getByRole("button", { name: "In orders" }).focus();
    fireEvent.keyDown(handle(), { key: "Home" });
    expect(handle()).toHaveFocus();
  });

  it("collapses the second pane at 100", async () => {
    render(<Desk collapse="second" />);
    handle().focus();
    await userEvent.keyboard("{End}");
    expect(handle()).toHaveAttribute("aria-valuenow", "100");
    expect(screen.queryByRole("region", { name: "Detail" })).toBeNull();
  });

  it("drags, snapping a collapsible pane shut below half its minimum", () => {
    const onSizeChange = vi.fn();
    render(<Desk collapse="first" onSizeChange={onSizeChange} />);
    const root = handle().parentElement!;
    vi.spyOn(root, "getBoundingClientRect").mockReturnValue({ left: 0, top: 0, right: 1000, bottom: 500, width: 1000, height: 500, x: 0, y: 0, toJSON: () => ({}) });
    fireEvent(handle(), new MouseEvent("pointerdown", { bubbles: true, button: 0, clientX: 500 }));
    const send = (type: string, clientX = 0) => act(() => void handle().dispatchEvent(new MouseEvent(type, { clientX, buttons: type === "pointermove" ? 1 : 0 })));
    send("pointermove", 300);
    send("pointermove", 150);
    send("pointermove", 90);
    send("pointerup");
    expect(onSizeChange.mock.calls.map(([s]) => s)).toEqual([30, 20, 0]);
    send("pointermove", 600);
    expect(handle()).toHaveAttribute("aria-valuenow", "0");
  });

  it("warns about a Split without two panes, a pane outside a Split, and an unnamed pane", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    render(<Split orientation="horizontal" label="x"><SplitPane label="Only">a</SplitPane></Split>);
    render(<SplitPane label="Loose">b</SplitPane>);
    render(
      <Split orientation="horizontal" label="y">
        <SplitPane>no name</SplitPane>
        <SplitPane>
          <Split orientation="vertical" label="z">
            <SplitPane label="Top">t</SplitPane>
            <SplitPane label="Bottom">b</SplitPane>
          </Split>
        </SplitPane>
      </Split>,
    );
    const messages = warn.mock.calls.map(([m]) => String(m));
    expect(messages.filter((m) => m.startsWith("Psi Split: a Split holds exactly two SplitPanes"))).toHaveLength(1);
    expect(messages.filter((m) => m.startsWith("Psi SplitPane: a SplitPane goes directly inside a Split"))).toHaveLength(1);
    // The first pane has no name; the frame pane holding a Split is exempt.
    expect(messages.filter((m) => m.startsWith("Psi SplitPane: name a pane"))).toHaveLength(1);
  });

  it("sanitises sizes and minimums before they reach the grid or aria", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { unmount } = render(<Desk size={NaN} />);
    expect(handle()).toHaveAttribute("aria-valuenow", "50");
    unmount();
    render(<Desk defaultSize={Infinity} />);
    expect(handle()).toHaveAttribute("aria-valuenow", "50");
    cleanup();
    render(
      <Split orientation="horizontal" label="x">
        <SplitPane label="A" minSize={12.4}>a</SplitPane>
        <SplitPane label="B" minSize={80}>b</SplitPane>
      </Split>,
    );
    expect(handle()).toHaveAttribute("aria-valuemin", "12");
    expect(handle()).toHaveAttribute("aria-valuemax", "50");
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("minSize is a percent from 0 to 50; got 80"));
  });

  it("warns about a pane once, not on every size change", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    render(
      <Split orientation="horizontal" label="x">
        <SplitPane minSize={60}>a</SplitPane>
        <SplitPane label="B">b</SplitPane>
      </Split>,
    );
    const before = warn.mock.calls.length;
    expect(before).toBe(2);
    handle().focus();
    await userEvent.keyboard("{ArrowLeft}{ArrowLeft}{ArrowRight}");
    expect(warn.mock.calls.length).toBe(before);
  });

  it("keeps a pane's own aria-label and hidden, and counts aria-label as a name", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    render(
      <Split orientation="horizontal" label="x">
        <SplitPane aria-label="Orders">a</SplitPane>
        <SplitPane label="Detail" hidden>b</SplitPane>
      </Split>,
    );
    expect(screen.getByRole("region", { name: "Orders" })).toBeInTheDocument();
    expect(screen.getByText("b")).toHaveAttribute("hidden");
    expect(warn.mock.calls.map(([m]) => String(m)).filter((m) => m.startsWith("Psi SplitPane: name a pane"))).toHaveLength(0);
  });

  it("leaves Alt, Ctrl and Meta chords alone", () => {
    const onSizeChange = vi.fn();
    render(<Desk collapse="first" onSizeChange={onSizeChange} />);
    for (const init of [
      { key: "ArrowLeft", altKey: true },
      { key: "ArrowRight", ctrlKey: true },
      { key: "Home", metaKey: true },
      { key: "End", altKey: true },
      { key: "Enter", metaKey: true },
    ]) {
      // fireEvent returns false when the handler prevented the default.
      expect(fireEvent.keyDown(handle(), init), JSON.stringify(init)).toBe(true);
    }
    expect(handle()).toHaveAttribute("aria-valuenow", "50");
    expect(onSizeChange).not.toHaveBeenCalled();
  });

  it("reopens a collapsed pane whose minimum is 0, by arrow and by Enter", () => {
    const Zero = () => (
      <Split orientation="horizontal" label="x" defaultSize={0}>
        <SplitPane label="A" minSize={0} collapsible>a</SplitPane>
        <SplitPane label="B">b</SplitPane>
      </Split>
    );
    const { unmount } = render(<Zero />);
    expect(handle()).toHaveAttribute("aria-valuetext", "Collapsed");
    fireEvent.keyDown(handle(), { key: "ArrowRight" });
    expect(handle()).toHaveAttribute("aria-valuenow", "2");
    unmount();
    render(<Zero />);
    fireEvent.keyDown(handle(), { key: "Enter" });
    expect(handle()).toHaveAttribute("aria-valuenow", "2");
    expect(screen.getByRole("region", { name: "A" })).toBeInTheDocument();
  });

  it("restores with Enter the last open size after a collapse by Home", () => {
    render(<Desk collapse="first" defaultSize={40} />);
    fireEvent.keyDown(handle(), { key: "Home" });
    expect(handle()).toHaveAttribute("aria-valuenow", "0");
    fireEvent.keyDown(handle(), { key: "Enter" });
    expect(handle()).toHaveAttribute("aria-valuenow", "40");
  });

  it("restores with Enter the size from before a drag that collapsed the pane (D192)", () => {
    render(<Desk collapse="first" />);
    const root = handle().parentElement!;
    vi.spyOn(root, "getBoundingClientRect").mockReturnValue({ left: 0, top: 0, right: 1000, bottom: 500, width: 1000, height: 500, x: 0, y: 0, toJSON: () => ({}) });
    fireEvent(handle(), new MouseEvent("pointerdown", { bubbles: true, button: 0, clientX: 500 }));
    const send = (type: string, clientX = 0) => act(() => void handle().dispatchEvent(new MouseEvent(type, { clientX, buttons: type === "pointermove" ? 1 : 0 })));
    send("pointermove", 330);
    send("pointermove", 50);
    send("pointerup");
    expect(handle()).toHaveAttribute("aria-valuenow", "0");
    fireEvent.keyDown(handle(), { key: "Enter" });
    expect(handle()).toHaveAttribute("aria-valuenow", "50");
  });

  it("restores with Enter the last open size after the app collapsed the pane", () => {
    function App() {
      const [size, setSize] = useState(40);
      return (
        <>
          <button onClick={() => setSize(0)}>Shut</button>
          <Desk collapse="first" size={size} onSizeChange={setSize} />
        </>
      );
    }
    render(<App />);
    act(() => screen.getByRole("button", { name: "Shut" }).click());
    expect(handle()).toHaveAttribute("aria-valuenow", "0");
    fireEvent.keyDown(handle(), { key: "Enter" });
    expect(handle()).toHaveAttribute("aria-valuenow", "40");
  });

  it("restores within the panes' current limits", () => {
    const onSizeChange = vi.fn();
    const Pair = ({ min }: { min: number }) => (
      <Split orientation="horizontal" label="x" defaultSize={15} onSizeChange={onSizeChange}>
        <SplitPane label="A" minSize={min} collapsible>a</SplitPane>
        <SplitPane label="B">b</SplitPane>
      </Split>
    );
    const { rerender } = render(<Pair min={10} />);
    fireEvent.keyDown(handle(), { key: "Enter" });
    expect(handle()).toHaveAttribute("aria-valuenow", "0");
    rerender(<Pair min={40} />);
    fireEvent.keyDown(handle(), { key: "Enter" });
    expect(handle()).toHaveAttribute("aria-valuenow", "40");
    expect(onSizeChange).toHaveBeenLastCalledWith(40);
  });

  it("leaves focus outside the split alone when the app collapses a pane", () => {
    function App() {
      const [size, setSize] = useState(40);
      return (
        <>
          <button onClick={() => setSize(0)}>Shut</button>
          <Desk collapse="first" size={size} onSizeChange={setSize} />
        </>
      );
    }
    render(<App />);
    const outside = screen.getByRole("button", { name: "Shut" });
    outside.focus();
    act(() => outside.click());
    expect(handle()).toHaveAttribute("aria-valuenow", "0");
    expect(handle()).not.toHaveFocus();
    expect(outside).toHaveFocus();
  });

  describe("a drag (D192)", () => {
    const rect = { left: 0, top: 0, right: 1000, bottom: 500, width: 1000, height: 500, x: 0, y: 0, toJSON: () => ({}) };
    const press = (init: MouseEventInit = {}) => {
      vi.spyOn(handle().parentElement!, "getBoundingClientRect").mockReturnValue(rect);
      fireEvent(handle(), new MouseEvent("pointerdown", { bubbles: true, button: 0, clientX: 500, ...init }));
    };
    const send = (type: string, init: MouseEventInit = {}) => act(() => void handle().dispatchEvent(new MouseEvent(type, init)));
    const drag = (clientX: number) => send("pointermove", { clientX, buttons: 1 });
    const dragging = () => handle().parentElement!.hasAttribute("data-dragging");

    it("restores the size from before the drag, through every step on the way down", () => {
      render(<Desk collapse="first" />);
      press();
      for (const x of [450, 350, 210, 150, 60]) drag(x);
      send("pointerup");
      expect(handle()).toHaveAttribute("aria-valuenow", "0");
      fireEvent.keyDown(handle(), { key: "Enter" });
      expect(handle()).toHaveAttribute("aria-valuenow", "50");
    });

    it("counts a drag that ends open as the last open size", () => {
      render(<Desk collapse="first" />);
      press();
      drag(50);
      drag(330);
      send("pointerup");
      fireEvent.keyDown(handle(), { key: "Enter" });
      fireEvent.keyDown(handle(), { key: "Enter" });
      expect(handle()).toHaveAttribute("aria-valuenow", "33");
    });

    it("ends when capture is lost", () => {
      render(<Desk />);
      press();
      drag(400);
      send("lostpointercapture");
      expect(dragging()).toBe(false);
      drag(600);
      expect(handle()).toHaveAttribute("aria-valuenow", "40");
    });

    it("ends at a move with the main button up, which resizes nothing", () => {
      render(<Desk />);
      press();
      drag(400);
      send("pointermove", { clientX: 600, buttons: 0 });
      expect(dragging()).toBe(false);
      expect(handle()).toHaveAttribute("aria-valuenow", "40");
      drag(600);
      expect(handle()).toHaveAttribute("aria-valuenow", "40");
      press();
      send("pointermove", { clientX: 600, buttons: 2 });
      expect(dragging()).toBe(false);
    });

    it("tells an app that ignores it each value once", () => {
      const onSizeChange = vi.fn();
      render(<Desk size={50} onSizeChange={onSizeChange} />);
      press();
      for (const x of [501, 480, 480, 481, 460, 480, 500]) drag(x);
      send("pointerup");
      expect(onSizeChange.mock.calls.map(([s]) => s)).toEqual([48, 46, 48, 50]);
    });

    it("follows one pointer at a time, whichever finger touched the page first", () => {
      render(<Desk />);
      vi.spyOn(handle().parentElement!, "getBoundingClientRect").mockReturnValue(rect);
      const touch = (type: string, pointerId: number, clientX: number, buttons = 1) =>
        fireEvent(handle(), Object.assign(new MouseEvent(type, { bubbles: true, clientX, buttons }), { pointerId, isPrimary: false }));
      // A thumb rests elsewhere on the page, so this finger is not the primary one.
      touch("pointerdown", 7, 500);
      expect(dragging()).toBe(true);
      touch("pointermove", 7, 400);
      touch("pointerdown", 8, 500);
      touch("pointermove", 8, 600);
      touch("pointerup", 8, 600, 0);
      expect(handle()).toHaveAttribute("aria-valuenow", "40");
      touch("pointermove", 7, 450);
      expect(handle()).toHaveAttribute("aria-valuenow", "45");
      touch("pointerup", 7, 450, 0);
      expect(dragging()).toBe(false);
      touch("pointerdown", 8, 450);
      touch("pointermove", 8, 600);
      expect(handle()).toHaveAttribute("aria-valuenow", "60");
    });

    it("begins again when the same pointer is pressed and its release never came", () => {
      const onSizeChange = vi.fn();
      render(<Desk size={50} onSizeChange={onSizeChange} />);
      press();
      press();
      drag(400);
      expect(onSizeChange.mock.calls).toEqual([[40]]);
      send("pointerup");
      expect(dragging()).toBe(false);
    });

    it("starts no text selection", () => {
      render(<Desk />);
      expect(fireEvent.mouseDown(handle())).toBe(false);
    });

    describe("marks the page's root, for the cursor outside the split", () => {
      const mark = () => document.documentElement.getAttribute("data-psi-split-dragging");

      it("with the split's orientation, from the press to the release", () => {
        render(<Desk />);
        expect(mark()).toBeNull();
        press();
        expect(mark()).toBe("horizontal");
        drag(400);
        expect(mark()).toBe("horizontal");
        send("pointerup");
        expect(mark()).toBeNull();
      });

      it("follows an orientation that changes during the drag", () => {
        const { rerender } = render(<Desk />);
        press();
        rerender(<Desk orientation="vertical" />);
        expect(mark()).toBe("vertical");
        send("pointerup");
        expect(mark()).toBeNull();
      });

      it.each(["pointercancel", "lostpointercapture"])("until %s", (type) => {
        render(<Desk />);
        press();
        expect(mark()).toBe("horizontal");
        send(type);
        expect(mark()).toBeNull();
      });

      it("until a move with no button down", () => {
        render(<Desk />);
        press();
        expect(mark()).toBe("horizontal");
        send("pointermove", { clientX: 600, buttons: 0 });
        expect(mark()).toBeNull();
      });

      it("until the split goes away in the middle of the drag", () => {
        const { unmount } = render(<Desk />);
        press();
        expect(mark()).toBe("horizontal");
        unmount();
        expect(mark()).toBeNull();
      });
    });
  });

  it("restores with Enter whichever pane is collapsed when both can be (D192)", () => {
    render(
      <Split orientation="horizontal" label="x" defaultSize={40}>
        <SplitPane label="A" collapsible>a</SplitPane>
        <SplitPane label="B" collapsible>b</SplitPane>
      </Split>,
    );
    fireEvent.keyDown(handle(), { key: "End" });
    expect(handle()).toHaveAttribute("aria-valuenow", "100");
    fireEvent.keyDown(handle(), { key: "Enter" });
    expect(handle()).toHaveAttribute("aria-valuenow", "40");
    fireEvent.keyDown(handle(), { key: "Enter" });
    expect(handle()).toHaveAttribute("aria-valuenow", "0");
    fireEvent.keyDown(handle(), { key: "Enter" });
    expect(handle()).toHaveAttribute("aria-valuenow", "40");
  });

  it("keeps a pane that starts at 0 or 100 open unless it can collapse", () => {
    const { unmount } = render(<Desk defaultSize={0} />);
    expect(handle()).toHaveAttribute("aria-valuenow", "20");
    unmount();
    render(<Desk defaultSize={100} />);
    expect(handle()).toHaveAttribute("aria-valuenow", "70");
  });

  it("says the size in the app's words, for each pane that is collapsed (D192)", () => {
    const valueText = (size: number, collapsed: "first" | "second" | null) =>
      collapsed ? `${collapsed === "first" ? "Orders" : "Detail"} hidden` : `${size} percent`;
    const { rerender } = render(<Desk size={40} valueText={valueText} />);
    expect(handle()).toHaveAttribute("aria-valuetext", "40 percent");
    rerender(<Desk size={0} collapse="first" valueText={valueText} />);
    expect(handle()).toHaveAttribute("aria-valuetext", "Orders hidden");
    rerender(<Desk size={100} collapse="second" valueText={valueText} />);
    expect(handle()).toHaveAttribute("aria-valuetext", "Detail hidden");
  });

  it("forwards refs and rest props", () => {
    const ref = { current: null as HTMLDivElement | null };
    render(<Desk ref={ref} data-testid="split" className="mine" />);
    expect(ref.current).toBe(screen.getByTestId("split"));
    expect(ref.current).toHaveClass("mine");
    expect(ref.current).toHaveAttribute("data-psi-split");
  });
});

describe("Split says what it cannot use, and can be named (D207)", () => {
  const split = (min: number | undefined, props = {}) => (
    <Split orientation="horizontal" label="Resize" {...props}>
      <SplitPane label="A" minSize={min}>a</SplitPane>
      <SplitPane label="B">b</SplitPane>
    </Split>
  );

  it.each([
    [Number.NaN, "got NaN. Psi uses 10"],
    [12.4, "got 12.4. Psi uses 12"],
    [80, "got 80. Psi uses 50"],
    [-5, "got -5. Psi uses 0"],
    [Number.POSITIVE_INFINITY, "got Infinity. Psi uses 50"],
  ])("a minSize of %s warns, with what is used instead", (min, line) => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    render(split(min));
    expect(warn).toHaveBeenCalledWith(expect.stringContaining(line));
    warn.mockRestore();
  });

  it("a whole one from 0 to 50, and none, say nothing", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    for (const min of [0, 20, 50, undefined]) render(split(min)).unmount();
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });

  it("groupLabel names the whole; without it the root has no role", () => {
    const { container, rerender } = render(split(20));
    expect(container.querySelector("[data-psi-split]")).not.toHaveAttribute("role");
    rerender(split(20, { groupLabel: "Orders and detail" }));
    expect(screen.getByRole("group", { name: "Orders and detail" })).toBe(container.querySelector("[data-psi-split]"));
    expect(screen.getByRole("separator")).toHaveAccessibleName("Resize");
  });
});
