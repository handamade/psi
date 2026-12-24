import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { IconChevronRight } from "../icons/IconChevronRight.js";
import { IconPlus } from "../icons/IconPlus.js";
import { Button } from "./Button.js";

const shape = (el: HTMLElement) => [...el.children].map((c) => c.tagName.toLowerCase());

describe("Button: fill, iconStart and iconEnd (D206)", () => {
  it("puts each icon on its side of a label it wraps itself", () => {
    render(<Button iconStart={<IconPlus />} iconEnd={<IconChevronRight />}>Add</Button>);
    const button = screen.getByRole("button", { name: "Add" });
    expect(shape(button)).toEqual(["svg", "span", "svg"]);
    expect(button.querySelector("span")).toHaveTextContent("Add");
  });

  it("takes one of them, and none that is false", () => {
    const { rerender } = render(<Button iconEnd={<IconChevronRight />}>Next</Button>);
    expect(shape(screen.getByRole("button"))).toEqual(["span", "svg"]);
    rerender(<Button iconStart={false}>Next</Button>);
    expect(shape(screen.getByRole("button"))).toEqual([]);
  });

  it("works on a link", () => {
    render(<Button href="/next" iconEnd={<IconChevronRight />}>Next</Button>);
    expect(shape(screen.getByRole("link", { name: "Next" }))).toEqual(["span", "svg"]);
  });

  it("keeps the loader first while busy, where the busy rules expect it", () => {
    render(<Button busy iconStart={<IconPlus />}>Add</Button>);
    expect(shape(screen.getByRole("button", { name: "Add" }))).toEqual(["svg", "svg", "span"]);
  });

  it("fill wraps a text label, so that it can end in an ellipsis, and leaves other content alone", () => {
    const { rerender } = render(<Button fill>Save {2} files</Button>);
    const button = screen.getByRole("button", { name: "Save 2 files" });
    expect(button.className).toMatch(/fill/);
    expect(button).not.toHaveAttribute("fill");
    expect(shape(button)).toEqual(["span"]);
    rerender(<Button fill><IconPlus /> <span>Add</span></Button>);
    expect(shape(screen.getByRole("button"))).toEqual(["svg", "span"]);
  });

  it("changes nothing without them", () => {
    render(<Button>Save</Button>);
    const button = screen.getByRole("button");
    expect(button.innerHTML).toBe("Save");
    expect(button.className).not.toMatch(/fill/);
  });
});
