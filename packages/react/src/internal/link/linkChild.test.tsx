import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { useRef } from "react";
import type { ReactNode } from "react";
import { joinClass, linkChild, linkLabel, opensElsewhere, useNestedLinkWarning } from "./linkChild.js";

const RouterLink = ({ to, children }: { to: string; children?: ReactNode }) => <a href={to}>{children}</a>;
const Label = () => <b>Cards</b>;

describe("linkChild (D204)", () => {
  it("is the one child with an href or a to", () => {
    const anchor = <a href="/cards">Cards</a>;
    const router = <RouterLink to="/cards">Cards</RouterLink>;
    expect(linkChild(anchor)).toBe(anchor);
    expect(linkChild(router)).toBe(router);
  });

  it("is not text, a fragment, several children, or another element", () => {
    for (const child of ["Cards", null, <><a href="/">x</a></>, [<a key="1" href="/">x</a>, "y"], <Label key="2" />, <span key="3">Cards</span>]) {
      expect(linkChild(child)).toBeNull();
    }
  });

  it("with `any`, is any one element but a fragment", () => {
    const label = <Label />;
    expect(linkChild(label, true)).toBe(label);
    expect(linkChild("Cards", true)).toBeNull();
    expect(linkChild(<>Cards</>, true)).toBeNull();
  });

  it("gives the label, also of a link whose children are a function of its state", () => {
    expect(linkLabel(linkChild(<a href="/">Home</a>)!)).toBe("Home");
    const Nav: (props: { to: string; children: (s: { isActive: boolean }) => ReactNode }) => null = () => null;
    expect(linkLabel(linkChild(<Nav to="/">{({ isActive }) => (isActive ? "on" : "off")}</Nav>)!)).toBe("off");
  });

  it("joins a class to the link's own, also one that is a function", () => {
    expect(joinClass("mine", "psi")).toBe("psi mine");
    expect(joinClass(undefined, "psi")).toBe("psi");
    const fn = joinClass((s: { isActive: boolean }) => (s.isActive ? "on" : undefined), "psi") as (s: unknown) => string;
    expect(fn({ isActive: true })).toBe("psi on");
    expect(fn({ isActive: false })).toBe("psi");
  });
});

describe("opensElsewhere (D204)", () => {
  it("is a press with a modifier or another button", () => {
    const press = { button: 0, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false };
    expect(opensElsewhere(press)).toBe(false);
    for (const key of ["metaKey", "ctrlKey", "shiftKey", "altKey"]) expect(opensElsewhere({ ...press, [key]: true })).toBe(true);
    expect(opensElsewhere({ ...press, button: 1 })).toBe(true);
  });
});

describe("useNestedLinkWarning (D204)", () => {
  function Part({ children }: { children: ReactNode }) {
    const ref = useRef<HTMLButtonElement>(null);
    useNestedLinkWarning(ref, "Tab");
    return <button ref={ref}>{children}</button>;
  }
  it("warns once about a link inside a button, and not about other content", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { rerender } = render(<Part><b>Cards</b></Part>);
    expect(warn).not.toHaveBeenCalled();
    rerender(<Part><a href="/x">Cards</a></Part>);
    rerender(<Part><a href="/y">Cards</a></Part>);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("Psi Tab"));
    expect(screen.getByRole("button")).toBeInTheDocument();
    warn.mockRestore();
  });
});
