import { describe, expect, it } from "vitest";
import { render } from "@testing-library/react";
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
