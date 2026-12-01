// packages/react/src/Dialog/DialogHardening.test.tsx
// D152: Dialog edge cases found by D149's reviews.
import { afterEach, describe, it, expect, vi } from "vitest";
import { render } from "@testing-library/react";
import { Dialog } from "./Dialog.js";

afterEach(() => vi.restoreAllMocks());

const noop = () => {};

describe("Dialog: one counted scroll lock (D152)", () => {
  it("nested dialogs removed in one commit leave the page scrollable", () => {
    const { rerender } = render(
      <Dialog open onClose={noop} title="Outer">
        <Dialog open onClose={noop} title="Inner">
          Body
        </Dialog>
      </Dialog>,
    );
    expect(document.body.style.overflow).toBe("hidden");
    rerender(<></>);
    expect(document.body.style.overflow).toBe("");
  });

  it("sibling dialogs removed in one commit leave the page scrollable", () => {
    const { rerender } = render(
      <>
        <Dialog open onClose={noop} title="A">a</Dialog>
        <Dialog open onClose={noop} title="B">b</Dialog>
      </>,
    );
    expect(document.body.style.overflow).toBe("hidden");
    rerender(<></>);
    expect(document.body.style.overflow).toBe("");
  });

  it("one dialog closing keeps the lock while another is open", () => {
    const { rerender } = render(
      <>
        <Dialog open onClose={noop} title="A">a</Dialog>
        <Dialog open onClose={noop} title="B">b</Dialog>
      </>,
    );
    rerender(
      <>
        <Dialog open={false} onClose={noop} title="A">a</Dialog>
        <Dialog open onClose={noop} title="B">b</Dialog>
      </>,
    );
    expect(document.body.style.overflow).toBe("hidden");
  });
});
