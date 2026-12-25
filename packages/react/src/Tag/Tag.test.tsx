import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Tag } from "./Tag.js";

describe("Tag", () => {
  it("renders children", () => {
    render(<Tag>Label</Tag>);
    expect(screen.getByText("Label")).toBeInTheDocument();
  });

  it("applies variant class", () => {
    const variants = [
      "neutral",
      "accent",
      "success",
      "warning",
      "danger",
    ] as const;
    for (const variant of variants) {
      const { container, unmount } = render(
        <Tag variant={variant}>{variant}</Tag>,
      );
      const tag = container.querySelector("span")!;
      expect(tag.className).toContain(variant);
      unmount();
    }
  });

  it("applies subtle variant class", () => {
    const { container } = render(
      <Tag variant="accent" subtle>
        Subtle
      </Tag>,
    );
    const tag = container.querySelector("span")!;
    expect(tag.className).toContain("accentSubtle");
  });

  it("does not show dismiss button by default", () => {
    render(<Tag>Label</Tag>);
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("shows dismiss button when onDismiss is provided", () => {
    render(<Tag onDismiss={() => {}}>Label</Tag>);
    expect(
      screen.getByRole("button", { name: "Remove Label" }),
    ).toBeInTheDocument();
  });

  it("calls onDismiss when dismiss button is clicked", async () => {
    const user = userEvent.setup();
    const onDismiss = vi.fn();
    render(<Tag onDismiss={onDismiss}>Dismissible</Tag>);
    await user.click(screen.getByRole("button", { name: "Remove Dismissible" }));
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it("defaults to neutral variant", () => {
    const { container } = render(<Tag>Default</Tag>);
    const tag = container.querySelector("span")!;
    expect(tag.className).toContain("neutral");
  });
});

describe("Tag hooks (D153)", () => {
  it("marks its element with data-psi-tag and data-variant, default included", () => {
    const { container } = render(<Tag>Paid</Tag>);
    const tag = container.firstElementChild!;
    expect(tag).toHaveAttribute("data-psi-tag");
    expect(tag).toHaveAttribute("data-variant", "neutral");
    expect(tag).not.toHaveAttribute("data-subtle");
    expect(tag).not.toHaveAttribute("data-struck");
  });

  it.each(["neutral", "accent", "success", "warning", "danger"] as const)("data-variant=%s", (variant) => {
    const { container } = render(<Tag variant={variant}>x</Tag>);
    expect(container.firstElementChild).toHaveAttribute("data-variant", variant);
  });

  it("has data-subtle and data-struck only when set", () => {
    const { container } = render(<Tag variant="accent" subtle struck>Paid</Tag>);
    const tag = container.firstElementChild!;
    expect(tag).toHaveAttribute("data-subtle", "");
    expect(tag).toHaveAttribute("data-struck", "");
  });

  it("marks the dismiss button with data-psi-tag-dismiss", () => {
    render(<Tag onDismiss={() => {}}>Berlin</Tag>);
    expect(screen.getByRole("button")).toHaveAttribute("data-psi-tag-dismiss");
  });
});

describe("Tag struck (D153)", () => {
  it("strikes the label, not the button, and says so in words", () => {
    const { container } = render(<Tag struck onDismiss={() => {}}>Paid</Tag>);
    const label = screen.getByText("Paid");
    expect(label).toHaveClass("psi-struck");
    expect(screen.getByRole("button")).not.toHaveClass("psi-struck");
    const word = container.querySelector(".psi-sr-only")!;
    expect(word).toHaveTextContent("No longer current:");
    expect(label.contains(word)).toBe(false);
  });

  it("struckLabel replaces the word, and null drops it", () => {
    const { container, rerender } = render(<Tag struck struckLabel="Cancelled:">Paid</Tag>);
    expect(container.querySelector(".psi-sr-only")).toHaveTextContent("Cancelled:");
    rerender(<Tag struck struckLabel={null}>Paid</Tag>);
    expect(container.querySelector(".psi-sr-only")).toBeNull();
  });

  it("renders no word and no strike when not struck, struckLabel or not", () => {
    const { container } = render(<Tag struckLabel="Cancelled:">Paid</Tag>);
    expect(container.querySelector(".psi-sr-only")).toBeNull();
    expect(screen.getByText("Paid")).not.toHaveClass("psi-struck");
  });
});

describe("Tag dismiss name (D153)", () => {
  it("is \"Remove\" followed by the tag's text", () => {
    render(<><Tag onDismiss={() => {}}>Berlin</Tag><Tag onDismiss={() => {}}>Paris</Tag></>);
    expect(screen.getByRole("button", { name: "Remove Berlin" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Remove Paris" })).toBeInTheDocument();
  });

  it("reads element children, and leaves the struck word out", () => {
    render(<Tag struck onDismiss={() => {}}><b>Search:</b> berlin</Tag>);
    expect(screen.getByRole("button", { name: "Remove Search: berlin" })).toBeInTheDocument();
  });

  it("dismissLabel wins and drops aria-labelledby", () => {
    render(<Tag onDismiss={() => {}} dismissLabel="Dismiss">Berlin</Tag>);
    const button = screen.getByRole("button", { name: "Dismiss" });
    expect(button).not.toHaveAttribute("aria-labelledby");
  });
});

describe("Tag dismiss hit area (D153, D173)", () => {
  const css = readFileSync(join(import.meta.dirname, "tag.module.css"), "utf8");
  const rule = (selector: string) => new RegExp(`${selector}\\s*\\{([^}]*)\\}`).exec(css)?.[1] ?? "";

  it("draws a 24px pseudo-element that ends at the tag's edge, centred on the height", () => {
    const before = rule("\\.dismiss::before");
    expect(before).toMatch(/width:\s*24px/);
    expect(before).toMatch(/height:\s*24px/);
    // The button ends 4px inside the tag, so 4px past the button is the edge.
    expect(before).toMatch(/inset-inline-end:\s*calc\(-1 \* var\(--psi-space-4\)\)/);
    expect(before).toMatch(/translate:\s*0 -50%/);
    // Without these three it is no box of its own, or starts at the middle (D208).
    expect(before).toMatch(/content:\s*""/);
    expect(before).toMatch(/position:\s*absolute/);
    expect(before).toMatch(/top:\s*50%/);
    expect(rule("\\.dismiss")).toMatch(/position:\s*relative/);
  });
});

describe("Tag markup (D173)", () => {
  it("has no id without a dismiss button, so two equal trees serialise alike", () => {
    const { container } = render(<><Tag>Paid</Tag><Tag struck>Paid</Tag></>);
    expect(container.querySelector("[id]")).toBeNull();
  });

  it("keeps the label's id for the dismiss button's name", () => {
    render(<Tag onDismiss={() => {}}>Berlin</Tag>);
    const ids = screen.getByRole("button").getAttribute("aria-labelledby")!.split(" ");
    expect(document.getElementById(ids[1])).toHaveTextContent("Berlin");
  });

  it("leaves a lone tag's dismiss button in the Tab order", () => {
    render(<Tag onDismiss={() => {}}>Berlin</Tag>);
    expect(screen.getByRole("button")).not.toHaveAttribute("tabindex");
  });
});

/** jsdom computes no cascade-layer rule, so the line itself is measured in
 * apps/storybook/vr/struck.interaction.spec.ts. */
describe("a struck container reaches the labels in it (D173)", () => {
  it.each([
    ["Tag", "Tag/tag.module.css", "label"],
    ["StatusTag", "StatusTag/status-tag.module.css", "label"],
    ["Count", "Count/count.module.css", "count"],
  ])("%s draws the line on its own box", (_name, file, box) => {
    const css = readFileSync(join(import.meta.dirname, "..", file), "utf8");
    const body = new RegExp(`:global\\(\\.psi-struck\\) \\.${box}:not\\(:where\\(button[^)]*\\) \\*\\)\\s*\\{([^}]*)\\}`).exec(css)?.[1] ?? "";
    expect(body).toMatch(/text-decoration-line:\s*line-through/);
    expect(body).toMatch(/text-decoration-thickness:\s*from-font/);
    expect(body).toMatch(/text-decoration-color:\s*currentColor/);
  });
});
