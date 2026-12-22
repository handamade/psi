import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { InlineAlert, LongList } from "../index.js";

/** D176. jsdom has no layout: when the box scrolls, and where the button sits,
 * are in apps/storybook/vr/long-list.interaction.spec.ts. */

const rows = (n: number) => Array.from({ length: n }, (_, i) => <li key={i}>Row {i + 1}</li>);
const items = () => screen.getAllByRole("listitem").map((li) => li.textContent);

afterEach(() => vi.restoreAllMocks());

describe("LongList", () => {
  it("shows the first item and says how many are hidden", () => {
    render(<LongList aria-label="Refused rows">{rows(18)}</LongList>);
    expect(items()).toEqual(["Row 1"]);
    expect(screen.queryByText("Row 2")).toBeNull();
    const button = screen.getByRole("button", { name: "Show 17 more", expanded: false });
    expect(button).toHaveAttribute("type", "button");
    expect(button).toHaveAttribute("aria-controls", screen.getByRole("list", { name: "Refused rows" }).id);
  });

  it("opens and closes by keyboard, and keeps focus on the button", async () => {
    const user = userEvent.setup();
    render(<LongList aria-label="Refused rows">{rows(18)}</LongList>);
    await user.tab();
    const button = screen.getByRole("button");
    expect(button).toHaveFocus();
    await user.keyboard("{Enter}");
    expect(items()).toHaveLength(18);
    expect(screen.getByRole("button", { name: "Show less", expanded: true })).toBe(button);
    expect(button).toHaveFocus();
    await user.keyboard(" ");
    expect(items()).toEqual(["Row 1"]);
    expect(screen.getByRole("button", { name: "Show 17 more", expanded: false })).toBe(button);
    expect(button).toHaveFocus();
  });

  it.each([[0], [1], [2]])("shows all of %i items, with no button", (n) => {
    render(<LongList aria-label="Refused rows">{rows(n)}</LongList>);
    expect(screen.queryAllByRole("listitem")).toHaveLength(n);
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("hides two of three", () => {
    render(<LongList aria-label="Refused rows">{rows(3)}</LongList>);
    expect(screen.getByRole("button", { name: "Show 2 more" })).toBeInTheDocument();
  });

  it("counts items in fragments, and not what renders nothing", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    render(
      <LongList aria-label="Refused rows">
        <><li>a</li><li>b</li></>
        {false}
        {null}
        <><li>c</li><><li>d</li></></>
      </LongList>,
    );
    await userEvent.click(screen.getByRole("button", { name: "Show 3 more" }));
    expect(items()).toEqual(["a", "b", "c", "d"]);
    expect(error.mock.calls.flat().join(" ")).not.toMatch(/key/);
  });

  it("groups digits, and takes translated words with their plural", async () => {
    const { rerender } = render(<LongList aria-label="Rows">{rows(1205)}</LongList>);
    expect(screen.getByRole("button", { name: "Show 1,204 more" })).toBeInTheDocument();
    const more = vi.fn((n: number) => `Показать ещё ${n} ${{ one: "строку", few: "строки" }[new Intl.PluralRules("ru").select(n) as "one"] ?? "строк"}`);
    rerender(<LongList aria-label="Rows" moreLabel={more} lessLabel="Свернуть">{rows(4)}</LongList>);
    expect(more).toHaveBeenLastCalledWith(3);
    await userEvent.click(screen.getByRole("button", { name: "Показать ещё 3 строки" }));
    expect(screen.getByRole("button", { name: "Свернуть" })).toBeInTheDocument();
  });

  it("stays open when the items change", async () => {
    const { rerender } = render(<LongList aria-label="Rows">{rows(5)}</LongList>);
    await userEvent.click(screen.getByRole("button"));
    rerender(<LongList aria-label="Rows">{rows(7)}</LongList>);
    expect(items()).toHaveLength(7);
  });

  it("does not submit a form around it", async () => {
    const submit = vi.fn((e: React.FormEvent) => e.preventDefault());
    render(<form onSubmit={submit}><LongList aria-label="Rows">{rows(5)}</LongList></form>);
    await userEvent.click(screen.getByRole("button"));
    expect(submit).not.toHaveBeenCalled();
  });

  it("is a named tab stop only while it overflows", async () => {
    vi.spyOn(Element.prototype, "clientHeight", "get").mockReturnValue(320);
    const height = vi.spyOn(Element.prototype, "scrollHeight", "get").mockReturnValue(320);
    render(<LongList aria-labelledby="t" id="root" className="mine" data-x="1">{rows(18)}</LongList>);
    expect(screen.queryByRole("region")).toBeNull();
    expect(screen.getByRole("list")).toHaveAttribute("aria-labelledby", "t");
    height.mockReturnValue(500);
    await userEvent.click(screen.getByRole("button"));
    const region = screen.getByRole("region");
    expect(region).toHaveAttribute("tabindex", "0");
    expect(region).toHaveAttribute("aria-labelledby", "t");
    expect(within(region).getByRole("list")).not.toHaveAttribute("aria-labelledby");
    expect(document.getElementById("root")).toHaveClass("mine");
    expect(document.getElementById("root")).toHaveAttribute("data-x", "1");
  });

  it("keeps a focused box focusable until focus leaves it", async () => {
    vi.spyOn(Element.prototype, "clientHeight", "get").mockReturnValue(320);
    const height = vi.spyOn(Element.prototype, "scrollHeight", "get").mockReturnValue(500);
    const { rerender } = render(<LongList aria-label="Rows">{rows(18)}</LongList>);
    await userEvent.click(screen.getByRole("button"));
    const region = screen.getByRole("region");
    region.focus();
    height.mockReturnValue(100);
    rerender(<LongList aria-label="Rows">{rows(4)}</LongList>);
    expect(region).toHaveFocus();
    expect(region).toHaveAttribute("tabindex", "0");
    await userEvent.tab();
    expect(screen.queryByRole("region")).toBeNull();
    expect(screen.getByRole("list", { name: "Rows" })).toBeInTheDocument();
  });

  it("hands focus back through the alert when the list no longer needs the button", async () => {
    function App() {
      const [n, setN] = useState(5);
      return (
        <>
          <button onClick={() => setN(1)}>Save</button>
          <InlineAlert><LongList aria-label="Rows">{rows(n)}</LongList></InlineAlert>
        </>
      );
    }
    render(<App />);
    const save = screen.getByRole("button", { name: "Save" });
    save.focus();
    screen.getByRole("button", { name: "Show 4 more" }).focus();
    save.click();
    await vi.waitFor(() => expect(save).toHaveFocus());
  });

  it("warns in development when it has no name", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    render(<LongList aria-label="">{rows(3)}</LongList>);
    expect(warn).toHaveBeenCalledTimes(1);
  });
});
