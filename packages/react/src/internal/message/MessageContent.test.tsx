import { describe, expect, it } from "vitest";
import { render } from "@testing-library/react";
import { Banner } from "../../Banner/Banner.js";
import { InlineAlert } from "../../InlineAlert/InlineAlert.js";

/** D176: CSS cannot see text that has no element, so the body says when the
 * message starts with some. The spacing itself is measured in a browser, by
 * apps/storybook/vr/messages.interaction.spec.ts. */
describe("a message that starts with text", () => {
  const body = (children: React.ReactNode) => {
    const { container } = render(<InlineAlert title="Refused">{children}</InlineAlert>);
    return container.querySelector("[data-psi-message-body]")!;
  };

  it.each<[string, React.ReactNode]>([
    ["text", "12 rows"],
    ["a number", 12],
    ["text and a list", ["12 rows", <ul key="l" />]],
    ["text in a fragment, after nothing", <>{null}{" "}<>12 rows<ul /></></>],
  ])("marks %s", (_, children) => {
    expect(body(children)).toHaveAttribute("data-leading-text");
  });

  it.each<[string, React.ReactNode]>([
    ["a list", <ul key="l" />],
    ["a paragraph, then text", <><p>12 rows</p>more</>],
    ["nothing", null],
    ["false, then an element", <>{false}<p>a</p></>],
  ])("does not mark %s", (_, children) => {
    expect(body(children)).not.toHaveAttribute("data-leading-text");
  });
});

/** An empty action would still take a line under a narrow message. */
describe("the action", () => {
  it.each<[string, React.ReactNode]>([["false", false], ["true", true], ["an empty string", ""], ["null", null]])(
    "renders nothing for %s",
    (_, action) => {
      const { container } = render(<InlineAlert action={action}>12 rows</InlineAlert>);
      expect(container.querySelector("[data-psi-message-body]")!.nextElementSibling).toBeNull();
    },
  );
  it.each([["InlineAlert", InlineAlert], ["Banner", Banner]])("has a hook in %s, and none without an action (D202)", (_, Message) => {
    const { container, rerender } = render(<Message action={<button>Retry</button>}>12 rows</Message>);
    const action = container.querySelector("[data-psi-message-action]");
    expect(action).toBe(container.querySelector("[data-psi-message-body]")!.nextElementSibling);
    expect(action).toHaveTextContent(/^Retry$/);
    rerender(<Message action={false}>12 rows</Message>);
    expect(container.querySelector("[data-psi-message-action]")).toBeNull();
  });
  it("renders 0", () => {
    const { container } = render(<InlineAlert action={0}>12 rows</InlineAlert>);
    expect(container.querySelector("[data-psi-message-body]")!.nextElementSibling).toHaveTextContent("0");
  });
});

describe("a message that ends with text", () => {
  it.each<[string, React.ReactNode, boolean]>([
    ["a list, then text", <><ul />Fix the file.</>, true],
    ["text in a nested fragment, then nothing", <><ul /><>Fix it.</>{" "}{null}</>, true],
    ["text, then a list", <>Two rows:<ul /></>, false],
    ["nothing", null, false],
  ])("%s", (_, children, marked) => {
    const { container } = render(<InlineAlert>{children}</InlineAlert>);
    expect(container.querySelector("[data-psi-message-body]")!.hasAttribute("data-trailing-text")).toBe(marked);
  });
});
