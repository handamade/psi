import { describe, it, expect, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createRef, useState } from "react";
import type { ComponentProps, FormEvent } from "react";
import { IconClose } from "../icons/IconClose.js";
import { IconButton } from "./IconButton.js";

const StarIcon = () => (
  <svg viewBox="0 0 16 16" aria-hidden="true">
    <path d="M8 0l2 6h6l-5 4 2 6-5-4-5 4 2-6-5-4h6z" />
  </svg>
);

describe("IconButton", () => {
  it("renders with aria-label", () => {
    render(
      <IconButton aria-label="Favorite">
        <StarIcon />
      </IconButton>,
    );
    expect(
      screen.getByRole("button", { name: "Favorite" }),
    ).toBeInTheDocument();
  });

  it("applies variant class", () => {
    const { container } = render(
      <IconButton variant="accent" aria-label="Action">
        <StarIcon />
      </IconButton>,
    );
    const btn = container.querySelector("button")!;
    expect(btn.className).toContain("accent");
  });

  it("applies size class", () => {
    const { container } = render(
      <IconButton size={40} aria-label="Action">
        <StarIcon />
      </IconButton>,
    );
    const btn = container.querySelector("button")!;
    expect(btn.className).toContain("size40");
  });

  it("is square (has iconButton base class)", () => {
    const { container } = render(
      <IconButton aria-label="Action">
        <StarIcon />
      </IconButton>,
    );
    const btn = container.querySelector("button")!;
    expect(btn.className).toContain("iconButton");
  });

  it("defaults to neutral variant and the density's default size", () => {
    const { container } = render(
      <IconButton aria-label="Default">
        <StarIcon />
      </IconButton>,
    );
    const btn = container.querySelector("button")!;
    expect(btn.className).toContain("neutral");
    expect(btn.className).toContain("sizeDefault");
    expect(btn.className).not.toContain("size32");
  });

  it("an explicit size wins", () => {
    const { container } = render(
      <IconButton aria-label="Close" size={32}>
        <StarIcon />
      </IconButton>,
    );
    expect(container.querySelector("button")!.className).toContain("size32");
  });

  it("handles click", async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(
      <IconButton aria-label="Click" onClick={onClick}>
        <StarIcon />
      </IconButton>,
    );
    await user.click(screen.getByRole("button", { name: "Click" }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("supports disabled", async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(
      <IconButton aria-label="Disabled" disabled onClick={onClick}>
        <StarIcon />
      </IconButton>,
    );
    const btn = screen.getByRole("button", { name: "Disabled" });
    expect(btn).toBeDisabled();
    await user.click(btn);
    expect(onClick).not.toHaveBeenCalled();
  });

  it("forwards ref", () => {
    const ref = createRef<HTMLButtonElement>();
    render(
      <IconButton aria-label="Ref" ref={ref}>
        <StarIcon />
      </IconButton>,
    );
    expect(ref.current).toBeInstanceOf(HTMLButtonElement);
  });

  it("applies all variant classes without error", () => {
    const variants = ["accent", "neutral", "ghost", "danger"] as const;
    for (const variant of variants) {
      const { unmount } = render(
        <IconButton variant={variant} aria-label={variant}>
          <StarIcon />
        </IconButton>,
      );
      expect(
        screen.getByRole("button", { name: variant }),
      ).toBeInTheDocument();
      unmount();
    }
  });

  it("applies all size classes without error", () => {
    const sizes = [24, 32, 40, 48] as const;
    for (const size of sizes) {
      const { unmount } = render(
        <IconButton size={size} aria-label={`Size ${size}`}>
          <StarIcon />
        </IconButton>,
      );
      expect(
        screen.getByRole("button", { name: `Size ${size}` }),
      ).toBeInTheDocument();
      unmount();
    }
  });

  it("renders an anchor when href is provided", () => {
    render(
      <IconButton href="/docs" variant="accent" aria-label="Docs">
        <StarIcon />
      </IconButton>,
    );
    const a = screen.getByRole("link", { name: "Docs" });
    expect(a).toHaveAttribute("href", "/docs");
  });

  it("disabled anchor is non-focusable and suppresses activation (D33)", async () => {
    const onClick = vi.fn();
    render(
      <IconButton href="/docs" disabled aria-label="Docs" onClick={onClick}>
        <StarIcon />
      </IconButton>,
    );
    const a = screen.getByLabelText("Docs");
    expect(a).not.toHaveAttribute("href");
    expect(a).toHaveAttribute("aria-disabled", "true");
    a.focus();
    expect(a).not.toHaveFocus();
    await userEvent.click(a).catch(() => {});
    expect(onClick).not.toHaveBeenCalled();
  });

  it("exposes its accessible name from aria-label", () => {
    render(
      <IconButton aria-label="Row actions">
        <svg aria-hidden="true" />
      </IconButton>,
    );
    expect(screen.getByRole("button", { name: "Row actions" })).toBeInTheDocument();
  });
});

describe("IconButton aria-disabled (D179)", () => {
  const renderIconButton = (props: Partial<ComponentProps<typeof IconButton>> = {}) => {
    const onClick = vi.fn();
    render(<IconButton aria-label="Buy" aria-disabled="true" onClick={onClick} {...props}><span>Buy</span></IconButton>);
    return onClick;
  };

  it.each(["true", true] as const)("takes the disabled look for %o and stays focusable", (value) => {
    renderIconButton({ "aria-disabled": value });
    const button = screen.getByRole("button", { name: "Buy" });
    expect(button).toHaveAttribute("aria-disabled", "true");
    expect(button).not.toBeDisabled();
    expect(button.className).toMatch(/disabled/);
    button.focus();
    expect(button).toHaveFocus();
  });

  it.each(["false", false, undefined] as const)("is an ordinary button for %o", async (value) => {
    const onClick = renderIconButton({ "aria-disabled": value });
    const button = screen.getByRole("button", { name: "Buy" });
    expect(button.className).not.toMatch(/disabled/);
    await userEvent.click(button);
    expect(onClick).toHaveBeenCalledOnce();
  });

  it("blocks the pointer, Enter and Space, and keeps focus", async () => {
    const onClick = renderIconButton();
    const button = screen.getByRole("button", { name: "Buy" });
    await userEvent.click(button);
    await userEvent.keyboard("{Enter} ");
    expect(onClick).not.toHaveBeenCalled();
    expect(button).toHaveFocus();
  });

  it("does not submit, by its own press or by Enter in a field", async () => {
    const onSubmit = vi.fn((e: FormEvent) => e.preventDefault());
    render(
      <form onSubmit={onSubmit}>
        <input aria-label="Amount" />
        <IconButton aria-label="Buy" type="submit" aria-disabled><span>Buy</span></IconButton>
      </form>,
    );
    await userEvent.click(screen.getByRole("button", { name: "Buy" }));
    await userEvent.type(screen.getByLabelText("Amount"), "5{Enter}");
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("hides the press from what is around it, as `disabled` does, but not from onClickCapture", async () => {
    const onRow = vi.fn();
    const onClickCapture = vi.fn();
    render(
      <div onClick={onRow}>
        <IconButton aria-label="Buy" aria-disabled onClickCapture={onClickCapture}><span>Buy</span></IconButton>
      </div>,
    );
    await userEvent.click(screen.getByRole("button", { name: "Buy" }));
    expect(onRow).not.toHaveBeenCalled();
    expect(onClickCapture).toHaveBeenCalledOnce();
  });

  it("with href, is a link in the tab order that goes nowhere", async () => {
    const onClick = renderIconButton({ href: "/buy" });
    const link = screen.getByRole("link", { name: "Buy" });
    expect(link).not.toHaveAttribute("href");
    expect(link).toHaveAttribute("aria-disabled", "true");
    expect(link.className).toMatch(/disabled/);
    expect(link.className).not.toMatch(/inert/);
    await userEvent.tab();
    expect(link).toHaveFocus();
    await userEvent.click(link);
    await userEvent.keyboard("{Enter}");
    expect(onClick).not.toHaveBeenCalled();
  });

  it("with href, Enter reaches onClickCapture as a click does, after the caller's own onKeyDown", async () => {
    const onClickCapture = vi.fn();
    const onKeyDown = vi.fn();
    renderIconButton({ href: "/buy", onClickCapture, onKeyDown });
    await userEvent.tab();
    await userEvent.keyboard("{Enter}");
    expect(onKeyDown).toHaveBeenCalledOnce();
    expect(onClickCapture).toHaveBeenCalledOnce();
  });

  it("`disabled` with href wins: out of the tab order, as before (D33)", async () => {
    renderIconButton({ href: "/buy", disabled: true, "aria-disabled": false });
    const link = screen.getByText("Buy").closest("a")!;
    expect(link).toHaveAttribute("aria-disabled", "true");
    expect(link).not.toHaveAttribute("tabindex");
    expect(link).not.toHaveAttribute("role");
    expect(link.className).toMatch(/inert/);
  });
});

describe("IconButton busy (D184)", () => {
  const button = () => screen.getByRole("button", { name: "Refresh" });

  it("swaps its icon for the loader, at the icon's size", () => {
    const { rerender } = render(<IconButton busy aria-label="Refresh"><IconClose size={16} data-testid="icon" /></IconButton>);
    expect(screen.queryByTestId("icon")).toBeNull();
    expect(button().children).toHaveLength(1);
    expect(button().firstElementChild).toHaveAttribute("width", "16");
    rerender(<IconButton busy aria-label="Refresh"><svg width="18" /></IconButton>);
    expect(button().firstElementChild).toHaveAttribute("width", "18");
    rerender(<IconButton busy aria-label="Refresh"><IconClose /></IconButton>);
    expect(button().firstElementChild).toHaveAttribute("width", "20");
    rerender(<IconButton aria-label="Refresh"><IconClose data-testid="icon" /></IconButton>);
    expect(screen.getByTestId("icon")).toBeInTheDocument();
  });

  it("is off to a press, keeps focus and its name, and says why it is off", async () => {
    const onClick = vi.fn();
    render(<IconButton busy aria-label="Refresh" onClick={onClick}><IconClose /></IconButton>);
    await userEvent.click(button());
    await userEvent.keyboard("{Enter} ");
    expect(onClick).not.toHaveBeenCalled();
    expect(button()).toHaveFocus();
    expect(button()).toHaveAttribute("aria-disabled", "true");
    expect(button()).toHaveAccessibleDescription("In progress");
    expect(button().className).not.toMatch(/disabled/);
  });

  it("with href, stays in the tab order and goes nowhere", () => {
    render(<IconButton busy href="/x" aria-label="Refresh"><IconClose /></IconButton>);
    const link = screen.getByRole("link", { name: "Refresh" });
    expect(link).not.toHaveAttribute("href");
    expect(link).toHaveAttribute("tabindex", "0");
  });

  it("with href, keeps it until the press that set busy is over, then drops it", async () => {
    function Report() {
      const [busy, setBusy] = useState(false);
      return <IconButton aria-label="Report" href="/report" busy={busy} onClick={(e) => { e.preventDefault(); setBusy(true); }}><svg /></IconButton>;
    }
    render(<Report />);
    const link = screen.getByRole("link", { name: "Report" });
    fireEvent.click(link);
    expect(link).toHaveAttribute("aria-disabled", "true");
    expect(link).toHaveAttribute("href", "/report");
    await waitFor(() => expect(link).not.toHaveAttribute("href"));
  });
});
