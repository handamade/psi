import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { useActivePoint } from "./useActivePoint";

function Harness({ count }: { count: number }) {
  const a = useActivePoint(count);
  return <div tabIndex={0} data-testid="p" data-active={a.active ?? ""} data-bykey={String(a.byKey)} onKeyDown={a.onKeyDown} onPointerEnter={() => a.point(1)} />;
}

/** What reached the key handler above the plot, as Psi's Dialog sees it: it skips an Escape only when the default was prevented. */
let seen: { key: string; prevented: boolean }[] = [];

async function setup(count = 4) {
  seen = [];
  render(
    <div onKeyDown={(e) => seen.push({ key: e.key, prevented: e.defaultPrevented })}>
      <Harness count={count} />
    </div>,
  );
  const el = screen.getByTestId("p");
  el.focus();
  return el;
}

describe("useActivePoint", () => {
  it("ArrowRight starts at 0 and then steps", async () => {
    const el = await setup();
    await userEvent.keyboard("{ArrowRight}");
    expect(el).toHaveAttribute("data-active", "0");
    await userEvent.keyboard("{ArrowRight}");
    expect(el).toHaveAttribute("data-active", "1");
  });
  it("ArrowLeft from nothing goes to the last", async () => {
    const el = await setup();
    await userEvent.keyboard("{ArrowLeft}");
    expect(el).toHaveAttribute("data-active", "3");
  });
  it("Home and End jump", async () => {
    const el = await setup();
    await userEvent.keyboard("{End}");
    expect(el).toHaveAttribute("data-active", "3");
    await userEvent.keyboard("{Home}");
    expect(el).toHaveAttribute("data-active", "0");
  });
  it("Escape clears an active point and keeps the key from a Dialog around it", async () => {
    const el = await setup();
    await userEvent.keyboard("{ArrowRight}{Escape}");
    expect(el).toHaveAttribute("data-active", "");
    expect(seen.find((k) => k.key === "Escape")).toEqual({ key: "Escape", prevented: true });
  });
  it("Escape with nothing active passes through untouched, so a Dialog around the chart closes", async () => {
    await setup();
    await userEvent.keyboard("{Escape}");
    expect(seen).toEqual([{ key: "Escape", prevented: false }]);
  });
  it("leaves Alt, Ctrl and Meta with an arrow, Home or End to the browser", async () => {
    const el = await setup();
    await userEvent.keyboard("{Alt>}{ArrowLeft}{/Alt}{Control>}{ArrowRight}{/Control}{Meta>}{ArrowDown}{End}{/Meta}");
    expect(el).toHaveAttribute("data-active", "");
    expect(seen.filter((k) => k.key.startsWith("Arrow") || k.key === "End").map((k) => k.prevented)).toEqual([false, false, false, false]);
    await userEvent.keyboard("{ArrowRight}");
    expect(el).toHaveAttribute("data-active", "0");
    expect(seen.at(-1)).toEqual({ key: "ArrowRight", prevented: true });
  });
  it("ArrowDown and ArrowUp move like Right and Left", async () => {
    const el = await setup();
    await userEvent.keyboard("{ArrowDown}{ArrowDown}");
    expect(el).toHaveAttribute("data-active", "1");
    await userEvent.keyboard("{ArrowUp}");
    expect(el).toHaveAttribute("data-active", "0");
  });
  it("clamps at both ends", async () => {
    const el = await setup(3);
    await userEvent.keyboard("{ArrowLeft}{ArrowRight}{ArrowRight}{ArrowRight}{ArrowRight}");
    expect(el).toHaveAttribute("data-active", "2");
    await userEvent.keyboard("{Home}{ArrowLeft}{ArrowLeft}");
    expect(el).toHaveAttribute("data-active", "0");
  });
  it("byKey is true after a key and false after point()", async () => {
    const el = await setup();
    await userEvent.keyboard("{ArrowRight}");
    expect(el).toHaveAttribute("data-bykey", "true");
    await userEvent.hover(el);
    expect(el).toHaveAttribute("data-active", "1");
    expect(el).toHaveAttribute("data-bykey", "false");
  });
  it("a point past the last row is gone for good, not only while the rows are (D187)", async () => {
    const { rerender } = render(<Harness count={4} />);
    const el = screen.getByTestId("p");
    el.focus();
    await userEvent.keyboard("{End}");
    expect(el).toHaveAttribute("data-active", "3");
    rerender(<Harness count={2} />);
    expect(el).toHaveAttribute("data-active", "");
    expect(el).toHaveAttribute("data-bykey", "false");
    rerender(<Harness count={4} />);
    expect(el).toHaveAttribute("data-active", "");
  });
});

describe("Shift with an arrow key (D214)", () => {
  const press = async (count: number, keys: string) => {
    const el = await setup(count);
    await userEvent.keyboard(keys);
    return el.getAttribute("data-active");
  };
  it("moves a twentieth of a long chart, and stops at the ends", async () => {
    expect(await press(1000, "{Home}{Shift>}{ArrowRight}{ArrowRight}{/Shift}")).toBe("100");
  });
  it("crosses 1,000 rows in 20 presses, and lands on the last one", async () => {
    expect(await press(1000, `{Home}{Shift>}${"{ArrowDown}".repeat(20)}{/Shift}`)).toBe("999");
  });
  it("crosses any longer chart in 20 presses at most", async () => {
    expect(await press(107, `{Home}{Shift>}${"{ArrowRight}".repeat(20)}{/Shift}`)).toBe("106");
  });
  it("moves five in a short one, and back", async () => {
    expect(await press(30, "{Home}{Shift>}{ArrowRight}{ArrowRight}{ArrowLeft}{/Shift}{ArrowRight}")).toBe("6");
  });
  it("starts where the arrow alone starts", async () => {
    expect(await press(30, "{Shift>}{ArrowRight}{/Shift}")).toBe("0");
  });
  it("starts at the last with the arrow back", async () => {
    expect(await press(30, "{Shift>}{ArrowUp}{/Shift}")).toBe("29");
  });
  it("leaves Page Up and Page Down to the page", async () => {
    expect(await press(1000, "{Home}{PageDown}{PageUp}")).toBe("0");
    expect(seen.filter((k) => k.key.startsWith("Page")).map((k) => k.prevented)).toEqual([false, false]);
  });
});
