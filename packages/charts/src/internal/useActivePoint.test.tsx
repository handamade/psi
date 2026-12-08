import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { useActivePoint } from "./useActivePoint";

function Harness({ count }: { count: number }) {
  const a = useActivePoint(count);
  return <div tabIndex={0} data-testid="p" data-active={a.active ?? ""} data-bykey={String(a.byKey)} onKeyDown={a.onKeyDown} onPointerEnter={() => a.point(1)} />;
}

async function setup(count = 4) {
  render(<Harness count={count} />);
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
  it("Escape clears", async () => {
    const el = await setup();
    await userEvent.keyboard("{ArrowRight}{Escape}");
    expect(el).toHaveAttribute("data-active", "");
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
});
