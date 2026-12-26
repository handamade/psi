import { describe, it, expect, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createRef, useState } from "react";
import type { ComponentProps, FormEvent } from "react";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Button } from "./Button.js";

describe("Button", () => {
  it("renders children", () => {
    render(<Button>Click me</Button>);
    expect(screen.getByRole("button", { name: "Click me" })).toBeInTheDocument();
  });

  it("applies variant class", () => {
    const { container } = render(<Button variant="accent">Go</Button>);
    const btn = container.querySelector("button")!;
    expect(btn.className).toContain("accent");
  });

  it("applies size class", () => {
    const { container } = render(<Button size={40}>Go</Button>);
    const btn = container.querySelector("button")!;
    expect(btn.className).toContain("size40");
  });

  it("defaults to neutral variant and the density's default size", () => {
    const { container } = render(<Button>Default</Button>);
    const btn = container.querySelector("button")!;
    expect(btn.className).toContain("neutral");
    expect(btn.className).toContain("sizeDefault");
    expect(btn.className).not.toContain("size32");
  });

  it("an explicit size wins", () => {
    const { container } = render(<Button size={32}>Thirty-two</Button>);
    expect(container.querySelector("button")!.className).toContain("size32");
  });

  it("handles click", async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Click</Button>);
    await user.click(screen.getByRole("button", { name: "Click" }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("supports disabled", async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(
      <Button disabled onClick={onClick}>
        Disabled
      </Button>,
    );
    const btn = screen.getByRole("button", { name: "Disabled" });
    expect(btn).toBeDisabled();
    await user.click(btn);
    expect(onClick).not.toHaveBeenCalled();
  });

  it("forwards ref", () => {
    const ref = createRef<HTMLButtonElement>();
    render(<Button ref={ref}>Ref</Button>);
    expect(ref.current).toBeInstanceOf(HTMLButtonElement);
    expect(ref.current!.textContent).toBe("Ref");
  });

  it("passes through native button attributes", () => {
    render(<Button type="submit" data-testid="btn">Submit</Button>);
    const btn = screen.getByTestId("btn");
    expect(btn).toHaveAttribute("type", "submit");
    expect(btn).toHaveAttribute("data-variant", "neutral");
  });

  it("applies all variant classes without error", () => {
    const variants = [
      "accent",
      "accent-subtle",
      "neutral",
      "neutral-subtle",
      "ghost",
      "danger",
      "danger-subtle",
    ] as const;
    for (const variant of variants) {
      const { unmount } = render(<Button variant={variant}>{variant}</Button>);
      const btn = screen.getByRole("button", { name: variant });
      expect(btn).toBeInTheDocument();
      unmount();
    }
  });

  it.each([["accentSubtle", "accent-subtle"], ["dangerSubtle", "danger-subtle"]])("%s: the label changes with the background when hovered and pressed (D207)", (cls, token) => {
    const css = readFileSync(join(import.meta.dirname, "button.module.css"), "utf8");
    for (const state of ["hover", "active"]) {
      const body = new RegExp(`\\.${cls}:${state}[^{]*\\{([^}]*)\\}`).exec(css)![1];
      expect(body).toContain(`background: var(--psi-button-${token}-bg-${state});`);
      expect(body).toContain(`color: var(--psi-button-${token}-fg-${state});`);
    }
  });

  it("applies all size classes without error", () => {
    const sizes = [24, 32, 40, 48] as const;
    for (const size of sizes) {
      const { unmount } = render(<Button size={size}>Size {size}</Button>);
      const btn = screen.getByRole("button", { name: `Size ${size}` });
      expect(btn).toBeInTheDocument();
      unmount();
    }
  });

  it("renders the outline variant", () => {
    render(<Button variant="outline">Ghost CTA</Button>);
    expect(screen.getByRole("button", { name: "Ghost CTA" }).className).toMatch(/outline/);
  });

  it("renders an anchor when href is provided", () => {
    render(<Button href="/docs" variant="accent">Docs</Button>);
    const a = screen.getByRole("link", { name: "Docs" });
    expect(a).toHaveAttribute("href", "/docs");
  });

  it("disabled anchor is non-focusable and suppresses activation (D33)", async () => {
    const onClick = vi.fn();
    render(<Button href="/docs" disabled onClick={onClick}>Docs</Button>);
    const a = screen.getByText("Docs");
    expect(a).not.toHaveAttribute("href");
    expect(a).toHaveAttribute("aria-disabled", "true");
    a.focus();
    expect(a).not.toHaveFocus();
    await userEvent.click(a).catch(() => {});
    expect(onClick).not.toHaveBeenCalled();
  });
});

describe("Button icon size (D97)", () => {
  // jsdom does no layout, so these read the rules; the rendered size is
  // measured in a browser by apps/storybook/vr/button-icon.interaction.spec.ts.
  const css = readFileSync(join(import.meta.dirname, "button.module.css"), "utf8");
  const rule = (selector: string) => {
    const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s*");
    return new RegExp(`${escaped}\\s*\\{([^}]*)\\}`).exec(css)?.[1];
  };
  for (const n of [24, 32, 40, 48] as const) {
    it(`sizes a direct svg child at size ${n} by its token, and keeps it from shrinking`, () => {
      const body = rule(`.size${n} > svg`);
      expect(body).toMatch(new RegExp(`inline-size:\\s*var\\(--psi-button-${n}-icon-size\\);`));
      expect(body).toMatch(new RegExp(`block-size:\\s*var\\(--psi-button-${n}-icon-size\\);`));
      expect(body).toMatch(/flex:\s*none;/);
    });
  }
});

describe("Button label max width (D98)", () => {
  // jsdom does no layout, so these read the rules; the truncation itself is
  // measured in a browser by apps/storybook/vr/button-label.interaction.spec.ts.
  const css = readFileSync(join(import.meta.dirname, "button.module.css"), "utf8");
  const body = new RegExp(String.raw`\.button\s*>\s*span\s*\{([^}]*)\}`).exec(css)?.[1] ?? "";
  it("caps a direct span label by the token and ends it in an ellipsis", () => {
    expect(body).toMatch(/max-inline-size:\s*var\(--psi-button-label-max-width\);/);
    expect(body).toMatch(/overflow:\s*hidden;/);
    expect(body).toMatch(/text-overflow:\s*ellipsis;/);
  });
  it("keeps the label from shrinking below its capped width", () => {
    expect(body).toMatch(/flex:\s*none;/);
  });
  it("keeps the whole label as the accessible name", () => {
    const name = "Alexandra Konstantinopoulou-Vasilakis";
    render(
      <Button style={{ ["--psi-button-label-max-width" as string]: "80px" }}>
        <span>{name}</span>
      </Button>,
    );
    expect(screen.getByRole("button", { name })).toBeInTheDocument();
  });
});

describe("Button aria-disabled (D179)", () => {
  const renderButton = (props: Partial<ComponentProps<typeof Button>> = {}) => {
    const onClick = vi.fn();
    render(<Button aria-disabled="true" onClick={onClick} {...props}>Buy</Button>);
    return onClick;
  };

  it.each(["true", true] as const)("takes the disabled look for %o and stays focusable", (value) => {
    renderButton({ "aria-disabled": value });
    const button = screen.getByRole("button", { name: "Buy" });
    expect(button).toHaveAttribute("aria-disabled", "true");
    expect(button).not.toBeDisabled();
    expect(button.className).toMatch(/disabled/);
    button.focus();
    expect(button).toHaveFocus();
  });

  it.each(["false", false, undefined] as const)("is an ordinary button for %o", async (value) => {
    const onClick = renderButton({ "aria-disabled": value });
    const button = screen.getByRole("button", { name: "Buy" });
    expect(button.className).not.toMatch(/disabled/);
    await userEvent.click(button);
    expect(onClick).toHaveBeenCalledOnce();
  });

  it("blocks the pointer, Enter and Space, and keeps focus", async () => {
    const onClick = renderButton();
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
        <Button type="submit" aria-disabled>Buy</Button>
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
        <Button aria-disabled onClickCapture={onClickCapture}>Buy</Button>
      </div>,
    );
    await userEvent.click(screen.getByRole("button", { name: "Buy" }));
    expect(onRow).not.toHaveBeenCalled();
    expect(onClickCapture).toHaveBeenCalledOnce();
  });

  it("with href, is a link in the tab order that goes nowhere", async () => {
    const onClick = renderButton({ href: "/buy" });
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
    renderButton({ href: "/buy", onClickCapture, onKeyDown });
    await userEvent.tab();
    await userEvent.keyboard("{Enter}");
    expect(onKeyDown).toHaveBeenCalledOnce();
    expect(onClickCapture).toHaveBeenCalledOnce();
  });

  it("`disabled` with href wins: out of the tab order, as before (D33)", async () => {
    renderButton({ href: "/buy", disabled: true, "aria-disabled": false });
    const link = screen.getByText("Buy").closest("a")!;
    expect(link).toHaveAttribute("aria-disabled", "true");
    expect(link).not.toHaveAttribute("tabindex");
    expect(link).not.toHaveAttribute("role");
    expect(link.className).toMatch(/inert/);
  });
});

describe("Button busy (D184)", () => {
  const button = () => screen.getByRole("button", { name: "Save" });

  it("is off to a press but keeps its name, and says why it is off", () => {
    render(<Button busy>Save</Button>);
    expect(button()).toHaveAttribute("aria-disabled", "true");
    expect(button()).not.toBeDisabled();
    expect(button()).toHaveAccessibleDescription("In progress");
    expect(button()).not.toHaveAttribute("aria-busy");
  });

  it("is an ordinary button without it", () => {
    const { container } = render(<Button busy={false}>Save</Button>);
    expect(button()).not.toHaveAttribute("aria-disabled");
    expect(button()).not.toHaveAttribute("aria-describedby");
    expect(container.querySelector("svg")).toBeNull();
  });

  it("draws the loader first, hidden, and does not fade", () => {
    render(<Button busy>Save</Button>);
    const loader = button().firstElementChild!;
    expect(loader.tagName).toBe("svg");
    expect(loader).toHaveAttribute("aria-hidden", "true");
    expect(button().className).toMatch(/busy/);
    expect(button().className).not.toMatch(/disabled/);
  });

  it("keeps the app's own description, and puts its own first", () => {
    render(
      <>
        <Button busy aria-describedby="note">Save</Button>
        <p id="note">Saves to the server.</p>
      </>,
    );
    expect(button()).toHaveAccessibleDescription("In progress Saves to the server.");
  });

  it.each(["button", "submit", "reset"] as const)("blocks pointer, Enter and Space with type=%s", async (type) => {
    const onClick = vi.fn();
    const onSubmit = vi.fn((e: FormEvent) => e.preventDefault());
    const onReset = vi.fn();
    render(
      <form onSubmit={onSubmit} onReset={onReset}>
        <input aria-label="Amount" />
        <Button busy type={type} onClick={onClick}>Save</Button>
      </form>,
    );
    await userEvent.click(button());
    await userEvent.keyboard("{Enter} ");
    expect(button()).toHaveFocus();
    if (type === "submit") await userEvent.type(screen.getByLabelText("Amount"), "5{Enter}");
    expect(onClick).not.toHaveBeenCalled();
    expect(onSubmit).not.toHaveBeenCalled();
    expect(onReset).not.toHaveBeenCalled();
  });

  it("turns busy on the element that has focus, and back", () => {
    const { rerender } = render(<Button>Save</Button>);
    const before = button();
    before.focus();
    rerender(<Button busy>Save</Button>);
    expect(button()).toBe(before);
    expect(before).toHaveFocus();
    rerender(<Button>Save</Button>);
    expect(before).toHaveFocus();
    expect(before).not.toHaveAttribute("aria-disabled");
  });

  it("wins over aria-disabled, and disabled wins over it", () => {
    const { rerender } = render(<Button busy aria-disabled="false">Save</Button>);
    expect(button()).toHaveAttribute("aria-disabled", "true");
    rerender(<Button busy aria-disabled>Save</Button>);
    expect(button().className).not.toMatch(/disabled/);
    rerender(<Button busy disabled>Save</Button>);
    expect(button()).toBeDisabled();
  });

  it("with href, is a link in the tab order that goes nowhere", async () => {
    const onClick = vi.fn();
    render(<Button busy href="/report" onClick={onClick}>Save</Button>);
    const link = screen.getByRole("link", { name: "Save" });
    expect(link).not.toHaveAttribute("href");
    expect(link).toHaveAttribute("aria-disabled", "true");
    expect(link).toHaveAccessibleDescription("In progress");
    await userEvent.tab();
    expect(link).toHaveFocus();
    await userEvent.click(link);
    await userEvent.keyboard("{Enter}");
    expect(onClick).not.toHaveBeenCalled();
  });

  it("with href, keeps it until the press that set busy is over, then drops it", async () => {
    // The browser follows the link after React has rendered what onClick set.
    function Report() {
      const [busy, setBusy] = useState(false);
      return <Button href="/report" busy={busy} onClick={(e) => { e.preventDefault(); setBusy(true); }}>Save</Button>;
    }
    render(<Report />);
    const link = screen.getByRole("link", { name: "Save" });
    fireEvent.click(link);
    expect(link).toHaveAttribute("aria-disabled", "true");
    expect(link).toHaveAttribute("href", "/report");
    await waitFor(() => expect(link).not.toHaveAttribute("href"));
  });

  it("opens on each press that sets busy, not only the first", async () => {
    const { rerender } = render(<Button href="/report">Save</Button>);
    const link = screen.getByRole("link", { name: "Save" });
    for (let i = 0; i < 2; i++) {
      rerender(<Button href="/report" busy>Save</Button>);
      expect(link).toHaveAttribute("href", "/report");
      await waitFor(() => expect(link).not.toHaveAttribute("href"));
      rerender(<Button href="/report">Save</Button>);
      expect(link).toHaveAttribute("href", "/report");
    }
  });

  it("starts no timer when it is not a link", () => {
    vi.useFakeTimers();
    render(<Button busy>Save</Button>);
    render(<Button>Save</Button>);
    expect(vi.getTimerCount()).toBe(0);
    vi.useRealTimers();
  });

  it("still takes dangerouslySetInnerHTML", () => {
    const { rerender } = render(<Button dangerouslySetInnerHTML={{ __html: "<b>Save</b>" }} />);
    expect(button()).toBeInTheDocument();
    rerender(<Button busy dangerouslySetInnerHTML={{ __html: "<b>Save</b>" }} />);
    expect(button()).toHaveAttribute("aria-disabled", "true");
  });
});

describe("Button caption, buy and sell (D223)", () => {
  it("draws the caption over the label, and both are its name", () => {
    render(<Button caption="Sell EUR">1.0851</Button>);
    const el = screen.getByRole("button", { name: "Sell EUR 1.0851" });
    expect(el.className).toMatch(/captioned/);
    expect(el.children).toHaveLength(1);
    expect([...el.firstElementChild!.children].map((n) => n.textContent)).toEqual(["Sell EUR", "1.0851"]);
  });

  it("is the button it was without one", () => {
    for (const caption of [undefined, null, false]) {
      const { container, unmount } = render(<Button caption={caption}>Save</Button>);
      expect(container.firstElementChild!.className).not.toMatch(/captioned/);
      expect(container.firstElementChild!.innerHTML).toBe("Save");
      unmount();
    }
  });

  it("keeps icons and the loader outside the two lines", () => {
    const { container } = render(<Button caption="Sell" iconStart={<svg data-testid="i" />} busy>1.0851</Button>);
    expect([...container.firstElementChild!.children].map((n) => n.tagName)).toEqual(["svg", "svg", "SPAN"]);
  });

  it("takes a caption as a link too", () => {
    render(<Button caption="Open" href="/x">Report</Button>);
    expect(screen.getByRole("link", { name: "Open Report" }).className).toMatch(/captioned/);
  });

  it.each(["buy", "sell"] as const)("has a %s variant", (variant) => {
    render(<Button variant={variant}>Go</Button>);
    expect(screen.getByRole("button")).toHaveAttribute("data-variant", variant);
    expect(screen.getByRole("button").className).toContain(variant);
  });
});
