import { describe, it, expect, vi } from "vitest";
import { useState } from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { CursorPagination } from "./CursorPagination.js";

describe("CursorPagination (D85)", () => {
  it("renders a nav with two buttons carrying visible text", () => {
    render(<CursorPagination hasPrevious hasNext onPrevious={() => {}} onNext={() => {}} />);
    expect(screen.getByRole("navigation", { name: "Pagination" })).toBeInTheDocument();
    const prev = screen.getByRole("button", { name: "Previous" });
    const next = screen.getByRole("button", { name: "Next" });
    expect(prev).toHaveTextContent("Previous");
    expect(next).toHaveTextContent("Next");
    for (const svg of document.querySelectorAll("svg")) expect(svg).toHaveAttribute("aria-hidden", "true");
    expect(document.querySelectorAll("svg")).toHaveLength(2);
  });

  it("takes translated labels and a nav label", () => {
    render(
      <CursorPagination
        hasPrevious
        hasNext
        onPrevious={() => {}}
        onNext={() => {}}
        previousLabel="Zurück"
        nextLabel="Weiter"
        aria-label="Seiten"
      />,
    );
    expect(screen.getByRole("navigation", { name: "Seiten" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Zurück" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Weiter" })).toBeInTheDocument();
  });

  it("disables only the direction that is unavailable", () => {
    render(<CursorPagination hasPrevious={false} hasNext onPrevious={() => {}} onNext={() => {}} />);
    expect(screen.getByRole("button", { name: "Previous" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Next" })).toBeEnabled();
  });

  it("calls onNext once per press, and never the other handler", async () => {
    const user = userEvent.setup();
    const onPrevious = vi.fn();
    const onNext = vi.fn();
    render(<CursorPagination hasPrevious hasNext onPrevious={onPrevious} onNext={onNext} />);
    await user.click(screen.getByRole("button", { name: "Next" }));
    expect(onNext).toHaveBeenCalledTimes(1);
    expect(onPrevious).not.toHaveBeenCalled();
  });

  it("calls nothing from a disabled button", async () => {
    const user = userEvent.setup();
    const onNext = vi.fn();
    render(<CursorPagination hasPrevious hasNext={false} onPrevious={() => {}} onNext={onNext} />);
    await user.click(screen.getByRole("button", { name: "Next" }));
    expect(onNext).not.toHaveBeenCalled();
  });

  it("merges className onto the nav", () => {
    render(<CursorPagination hasPrevious hasNext onPrevious={() => {}} onNext={() => {}} className="mine" />);
    const nav = screen.getByRole("navigation");
    expect(nav.className.split(" ")).toContain("mine");
    expect(nav.className.split(" ").length).toBeGreaterThan(1);
  });
});

describe("CursorPagination keeps focus when a button disables itself (D127)", () => {
  // Three pages by token: index 0..last.
  function Controlled({ start, last = 2 }: { start: number; last?: number }) {
    const [index, setIndex] = useState(start);
    return (
      <CursorPagination
        hasPrevious={index > 0}
        hasNext={index < last}
        onPrevious={() => setIndex((i) => i - 1)}
        onNext={() => setIndex((i) => i + 1)}
      />
    );
  }

  it("moves focus to Previous when Next reaches the end", async () => {
    const user = userEvent.setup();
    render(<Controlled start={1} />);
    screen.getByRole("button", { name: "Next" }).focus();
    await user.keyboard("{Enter}");
    expect(screen.getByRole("button", { name: "Next" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Previous" })).toHaveFocus();
  });

  it("moves focus to Next when Previous reaches the start", async () => {
    const user = userEvent.setup();
    render(<Controlled start={1} />);
    screen.getByRole("button", { name: "Previous" }).focus();
    await user.keyboard("{Enter}");
    expect(screen.getByRole("button", { name: "Next" })).toHaveFocus();
  });

  it("leaves focus on Next while it stays enabled", async () => {
    const user = userEvent.setup();
    render(<Controlled start={0} />);
    const next = screen.getByRole("button", { name: "Next" });
    next.focus();
    await user.keyboard("{Enter}");
    expect(next).toHaveFocus();
  });

  it("moves no focus when the other button is disabled too", async () => {
    // A list that empties on the way: after Next, neither direction exists.
    function Emptying() {
      const [empty, setEmpty] = useState(false);
      return (
        <CursorPagination
          hasPrevious={false}
          hasNext={!empty}
          onPrevious={() => {}}
          onNext={() => setEmpty(true)}
        />
      );
    }
    const user = userEvent.setup();
    render(<Emptying />);
    screen.getByRole("button", { name: "Next" }).focus();
    await user.keyboard("{Enter}");
    expect(screen.getByRole("button", { name: "Next" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Previous" })).not.toHaveFocus();
  });

  it("moves no focus for a click on a button that did not have it", () => {
    render(<Controlled start={1} />);
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(screen.getByRole("button", { name: "Previous" })).not.toHaveFocus();
  });

  it("takes the density's button size without a size, and the size with one (D196)", () => {
    const pager = <CursorPagination hasPrevious hasNext onPrevious={() => {}} onNext={() => {}} />;
    const { rerender } = render(pager);
    for (const b of screen.getAllByRole("button")) expect(b.className).toContain("sizeDefault");
    rerender(<CursorPagination hasPrevious hasNext onPrevious={() => {}} onNext={() => {}} size={32} />);
    for (const b of screen.getAllByRole("button")) expect(b.className).not.toContain("sizeDefault");
  });
});

describe("CursorPagination while a page loads (D200)", () => {
  function Loading({ start = 1, last = 2, onAsk }: { start?: number; last?: number; onAsk?: () => void }) {
    const [index, setIndex] = useState(start);
    const [busy, setBusy] = useState(false);
    const go = (by: number) => {
      onAsk?.();
      setIndex((i) => i + by);
      setBusy(true);
    };
    return (
      <>
        <CursorPagination busy={busy} page={index + 1} hasPrevious={index > 0} hasNext={index < last} onPrevious={() => go(-1)} onNext={() => go(1)} />
        <i data-testid="finish" onClick={() => setBusy(false)} />
      </>
    );
  }
  const status = () => document.querySelector("[data-psi-pagination-status]");

  it("hands focus on from the other arrow, when that one has ended meanwhile", async () => {
    render(<Loading start={1} />);
    const next = screen.getByRole("button", { name: "Next" });
    const previous = screen.getByRole("button", { name: "Previous" });
    await userEvent.click(previous);
    await userEvent.click(next);
    next.focus();
    previous.focus();
    fireEvent.click(screen.getByTestId("finish"));
    expect(previous).toBeDisabled();
    expect(next).toHaveFocus();
  });

  it("asks once, keeps focus on the pressed button at an end, then moves on and says the page", async () => {
    const asked = vi.fn();
    render(<Loading onAsk={asked} />);
    const next = screen.getByRole("button", { name: "Next" });
    const previous = screen.getByRole("button", { name: "Previous" });
    next.focus();
    await userEvent.keyboard("{Enter}{Enter}");
    await userEvent.click(previous);
    expect(asked).toHaveBeenCalledTimes(1);
    next.focus();
    expect(next).toBeEnabled();
    expect(next).toHaveAccessibleDescription("In progress");
    expect(previous).toHaveAttribute("aria-disabled", "true");
    expect(status()).toBeEmptyDOMElement();
    fireEvent.click(screen.getByTestId("finish"));
    expect(next).toBeDisabled();
    expect(previous).toHaveFocus();
    expect(status()).toHaveTextContent("Page 3");
  });

  it("submits no form", async () => {
    const onSubmit = vi.fn((e: { preventDefault: () => void }) => e.preventDefault());
    render(<form onSubmit={onSubmit}><CursorPagination hasPrevious hasNext onPrevious={() => {}} onNext={() => {}} /></form>);
    await userEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(onSubmit).not.toHaveBeenCalled();
  });
});
