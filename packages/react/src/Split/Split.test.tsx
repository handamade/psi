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
    const send = (type: string, clientX = 0) => act(() => void handle().dispatchEvent(new MouseEvent(type, { clientX })));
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

  it("forwards refs and rest props", () => {
    const ref = { current: null as HTMLDivElement | null };
    render(<Desk ref={ref} data-testid="split" className="mine" />);
    expect(ref.current).toBe(screen.getByTestId("split"));
    expect(ref.current).toHaveClass("mine");
    expect(ref.current).toHaveAttribute("data-psi-split");
  });
});
