import { StrictMode, useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Banner, Dialog, InlineAlert, Tag } from "../../index.js";
import type { BannerFocusReturnReason, InlineAlertFocusReturnReason } from "../../index.js";
import type { FocusReturnEvent } from "./focusReturn.js";

/** D176: a message that held focus hands it back when it goes, or when only
 * the control that held it does. */

const tick = () => new Promise((r) => setTimeout(r, 0));
type Handler = (event: FocusReturnEvent<BannerFocusReturnReason | InlineAlertFocusReturnReason>) => void;

function Page({ kind, onFocusReturn, keepOpener = true, disableOpener = false, removes = "message" }: {
  kind: "banner" | "alert";
  onFocusReturn?: Handler;
  keepOpener?: boolean;
  disableOpener?: boolean;
  removes?: "message" | "action";
}) {
  const [message, setMessage] = useState(true);
  const [action, setAction] = useState(true);
  const press = () => (removes === "message" ? setMessage(false) : setAction(false));
  const button = action ? <button onClick={press}>Act</button> : undefined;
  const gone = !message || !action;
  return (
    <>
      {(keepOpener || !gone) && <button disabled={disableOpener && gone}>Save</button>}
      <button>Elsewhere</button>
      {message && kind === "banner" && (
        <Banner action={button} onDismiss={() => setMessage(false)} onFocusReturn={onFocusReturn}>Failed.</Banner>
      )}
      {message && kind === "alert" && (
        <InlineAlert action={button} onFocusReturn={onFocusReturn}>Failed.</InlineAlert>
      )}
    </>
  );
}

const act = () => screen.getByRole("button", { name: "Act" });
async function reach(name = "Save") {
  screen.getByRole("button", { name }).focus();
  act().focus();
}

describe.each(["banner", "alert"] as const)("%s", (kind) => {
  it("hands focus back to where it was when it goes away", async () => {
    const user = userEvent.setup();
    const onFocusReturn = vi.fn<Handler>();
    render(<Page kind={kind} onFocusReturn={onFocusReturn} />);
    await reach();
    await user.keyboard("{Enter}");
    await tick();
    const save = screen.getByRole("button", { name: "Save" });
    expect(save).toHaveFocus();
    expect(onFocusReturn).toHaveBeenCalledTimes(1);
    expect(onFocusReturn.mock.calls[0][0]).toMatchObject({ target: save, reason: `${kind}-removed` });
  });

  it("hands focus back when only the pressed action goes away", async () => {
    const user = userEvent.setup();
    const onFocusReturn = vi.fn<Handler>();
    render(<Page kind={kind} removes="action" onFocusReturn={onFocusReturn} />);
    await reach();
    await user.keyboard("{Enter}");
    await tick();
    expect(screen.getByText("Failed.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Save" })).toHaveFocus();
    expect(onFocusReturn.mock.calls.map(([e]) => e.reason)).toEqual(["control-removed"]);
  });

  it("lets a handler take over, or decline", async () => {
    const user = userEvent.setup();
    const { unmount } = render(
      <Page kind={kind} onFocusReturn={() => screen.getByRole("button", { name: "Elsewhere" }).focus()} />,
    );
    await reach();
    await user.keyboard("{Enter}");
    await tick();
    expect(screen.getByRole("button", { name: "Elsewhere" })).toHaveFocus();
    unmount();

    render(<Page kind={kind} onFocusReturn={(e) => e.preventDefault()} />);
    await reach();
    await user.keyboard("{Enter}");
    await tick();
    expect(document.body).toHaveFocus();
  });

  it.each([
    ["gone", { keepOpener: false }],
    ["disabled", { disableOpener: true }],
  ])("has no target when the element before is %s", async (_, props) => {
    const user = userEvent.setup();
    const onFocusReturn = vi.fn<Handler>();
    render(<Page kind={kind} onFocusReturn={onFocusReturn} {...props} />);
    await reach();
    await user.keyboard("{Enter}");
    await tick();
    expect(document.body).toHaveFocus();
    expect(onFocusReturn.mock.calls[0][0].target).toBeNull();
  });

  it("does not take <body> for a place to go back to", async () => {
    const user = userEvent.setup();
    const onFocusReturn = vi.fn<Handler>();
    render(<Page kind={kind} onFocusReturn={onFocusReturn} />);
    act().focus(); // jsdom reports <body> as the related target here
    await user.keyboard("{Enter}");
    await tick();
    expect(onFocusReturn.mock.calls[0][0].target).toBeNull();
  });

  it("forgets the element once focus has left the message", async () => {
    const user = userEvent.setup();
    render(<Page kind={kind} />);
    await reach("Save");
    await reach("Elsewhere");
    await user.keyboard("{Enter}");
    await tick();
    expect(screen.getByRole("button", { name: "Elsewhere" })).toHaveFocus();
  });

  it("has no target when focus left the message and came back from nowhere", async () => {
    const user = userEvent.setup();
    const onFocusReturn = vi.fn<Handler>();
    render(<Page kind={kind} onFocusReturn={onFocusReturn} />);
    await reach();
    act().blur();
    await tick();
    act().focus();
    await user.keyboard("{Enter}");
    await tick();
    expect(onFocusReturn.mock.calls[0][0].target).toBeNull();
  });

  it("keeps the element when only the window lost focus", async () => {
    const user = userEvent.setup();
    render(<Page kind={kind} />);
    await reach();
    // What a browser fires on a window switch: the active element stays.
    act().dispatchEvent(new FocusEvent("focusout", { bubbles: true }));
    await tick();
    act().dispatchEvent(new FocusEvent("focusin", { bubbles: true }));
    await user.keyboard("{Enter}");
    await tick();
    expect(screen.getByRole("button", { name: "Save" })).toHaveFocus();
  });

  it("leaves focus where the app put it in the same handler", async () => {
    const user = userEvent.setup();
    const onFocusReturn = vi.fn<Handler>();
    render(<Page kind={kind} onFocusReturn={onFocusReturn} />);
    await reach();
    act().addEventListener("click", () => screen.getByRole("button", { name: "Elsewhere" }).focus());
    await user.keyboard("{Enter}");
    await tick();
    expect(onFocusReturn).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Elsewhere" })).toHaveFocus();
  });

  it("does nothing when focus was not inside", async () => {
    const onFocusReturn = vi.fn<Handler>();
    const { rerender } = render(<><button>Save</button><Page kind={kind} onFocusReturn={onFocusReturn} /></>);
    screen.getAllByRole("button", { name: "Save" })[0].focus();
    rerender(<><button>Save</button></>);
    await tick();
    expect(onFocusReturn).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Save" })).toHaveFocus();
  });

  it("works under StrictMode", async () => {
    const user = userEvent.setup();
    const onFocusReturn = vi.fn<Handler>();
    render(<StrictMode><Page kind={kind} onFocusReturn={onFocusReturn} /></StrictMode>);
    await reach();
    await user.keyboard("{Enter}");
    await tick();
    expect(screen.getByRole("button", { name: "Save" })).toHaveFocus();
    expect(onFocusReturn).toHaveBeenCalledTimes(1);
  });
});

describe("the message itself, and what is around it", () => {
  it("hands back focus the app had put on the message", async () => {
    function App() {
      const [open, setOpen] = useState(true);
      return (
        <>
          <button onClick={() => setOpen(false)}>Save</button>
          {open && <InlineAlert tabIndex={-1} data-testid="alert">Failed.</InlineAlert>}
        </>
      );
    }
    render(<App />);
    const save = screen.getByRole("button", { name: "Save" });
    save.focus();
    screen.getByTestId("alert").focus();
    save.click(); // element.click() moves no focus
    await tick();
    expect(save).toHaveFocus();
  });

  it("lets a removed Tag inside hand focus on first", async () => {
    const user = userEvent.setup();
    const onFocusReturn = vi.fn<Handler>();
    function App() {
      const [tags, setTags] = useState(["Berlin", "Paris"]);
      return (
        <>
          <button>Save</button>
          <InlineAlert onFocusReturn={onFocusReturn}>
            <div>{tags.map((t) => <Tag key={t} onDismiss={() => setTags(tags.filter((x) => x !== t))}>{t}</Tag>)}</div>
          </InlineAlert>
        </>
      );
    }
    render(<App />);
    screen.getByRole("button", { name: "Save" }).focus();
    screen.getByRole("button", { name: "Remove Berlin" }).focus();
    await user.keyboard("{Enter}");
    await tick();
    expect(screen.getByRole("button", { name: "Remove Paris" })).toHaveFocus();
    expect(onFocusReturn).not.toHaveBeenCalled();
  });

  it("does not offer an element outside the message's dialog", async () => {
    const onFocusReturn = vi.fn<Handler>();
    function App() {
      const [open, setOpen] = useState(true);
      return (
        <>
          <button>Opener</button>
          <Dialog open onClose={() => {}} title="Import">
            <button onClick={() => setOpen(false)}>Hide</button>
            {open && <InlineAlert action={<button>Act</button>} onFocusReturn={onFocusReturn}>Failed.</InlineAlert>}
          </Dialog>
        </>
      );
    }
    render(<App />);
    screen.getByRole("button", { name: "Opener" }).focus();
    act().focus();
    screen.getByRole("button", { name: "Hide" }).click();
    await tick();
    expect(onFocusReturn.mock.calls[0][0].target).toBeNull();
  });

  it("keeps a ref callback's own cleanup", () => {
    const cleanup = vi.fn();
    const ref = vi.fn(() => cleanup);
    const { rerender, unmount } = render(<InlineAlert ref={ref}>a</InlineAlert>);
    rerender(<InlineAlert ref={ref}>b</InlineAlert>);
    expect(ref).toHaveBeenCalledTimes(1);
    unmount();
    expect(cleanup).toHaveBeenCalledTimes(1);
    expect(ref).toHaveBeenCalledTimes(1);
  });

  /** Two messages; each goes when its button is pressed, "Both" takes both. */
  function Two({ onFocusReturn }: { onFocusReturn?: Handler }) {
    const [a, setA] = useState(true);
    const [b, setB] = useState(true);
    return (
      <>
        <button>Save</button>
        {a && <InlineAlert action={<button onClick={() => setA(false)}>A</button>} onFocusReturn={onFocusReturn}>First.</InlineAlert>}
        {b && (
          <Banner action={<><button onClick={() => setB(false)}>B</button><button onClick={() => { setA(false); setB(false); }}>Both</button></>}>
            Second.
          </Banner>
        )}
      </>
    );
  }
  const focus = (...names: string[]) => names.forEach((name) => screen.getByRole("button", { name }).focus());

  it("remembers where focus was before a message it came through", async () => {
    const user = userEvent.setup();
    render(<Two />);
    focus("Save", "A", "B");
    await user.keyboard("{Enter}");
    await tick();
    expect(screen.getByRole("button", { name: "A" })).toHaveFocus();
    await user.keyboard("{Enter}");
    await tick();
    expect(screen.getByRole("button", { name: "Save" })).toHaveFocus();
  });

  it("goes past a message removed with it", async () => {
    const user = userEvent.setup();
    render(<Two />);
    focus("Save", "A", "Both");
    await user.keyboard("{Enter}");
    await tick();
    expect(screen.getByRole("button", { name: "Save" })).toHaveFocus();
  });

  it.each([
    ["a ref", { ref: (n: HTMLElement | null) => n?.focus(), tabIndex: -1 }],
    ["autoFocus", { action: <button autoFocus>Act</button> }],
  ])("remembers where focus was when the message takes it on mount, through %s", async (_, props) => {
    const user = userEvent.setup();
    function App() {
      const [open, setOpen] = useState(false);
      return (
        <div onKeyDown={(e) => e.key === "Escape" && setOpen(false)}>
          <button onClick={() => setOpen(true)}>Save</button>
          {open && <InlineAlert data-testid="alert" {...props}>Failed.</InlineAlert>}
        </div>
      );
    }
    render(<StrictMode><App /></StrictMode>);
    focus("Save");
    await user.keyboard("{Enter}");
    expect(screen.getByTestId("alert")).toContainElement(document.activeElement as HTMLElement);
    await user.keyboard("{Escape}");
    await tick();
    expect(screen.getByRole("button", { name: "Save" })).toHaveFocus();
  });

  it("a declined hand-back stands for what is around it and inside it", async () => {
    const user = userEvent.setup();
    const alert = vi.fn<Handler>();
    const tag = vi.fn();
    function App({ decline }: { decline: "tag" | "alert" }) {
      const [tags, setTags] = useState(true);
      const [open, setOpen] = useState(true);
      return (
        <>
          <button>Save</button>
          {open && (
            <InlineAlert onFocusReturn={(e) => { alert(e); if (decline === "alert") e.preventDefault(); }}>
              <div>
                {tags && (
                  <Tag
                    onDismiss={() => (decline === "tag" ? setTags(false) : setOpen(false))}
                    onFocusReturn={(e) => { tag(e); if (decline === "tag") e.preventDefault(); }}
                  >
                    Berlin
                  </Tag>
                )}
              </div>
            </InlineAlert>
          )}
        </>
      );
    }
    const { unmount } = render(<App decline="tag" />);
    focus("Save", "Remove Berlin");
    await user.keyboard("{Enter}");
    await tick();
    expect(document.body).toHaveFocus();
    expect(tag).toHaveBeenCalledTimes(1);
    expect(alert).not.toHaveBeenCalled();
    unmount();
    tag.mockClear();

    render(<App decline="alert" />);
    focus("Save", "Remove Berlin");
    await user.keyboard("{Enter}");
    await tick();
    expect(document.body).toHaveFocus();
    expect(alert).toHaveBeenCalledTimes(1);
    expect(tag).not.toHaveBeenCalled();
  });

  it("does not offer an inert element", async () => {
    const user = userEvent.setup();
    const onFocusReturn = vi.fn<Handler>();
    render(<><div data-testid="page"><button>Save</button></div><Page kind="alert" keepOpener={false} onFocusReturn={onFocusReturn} /></>);
    screen.getAllByRole("button", { name: "Save" })[0].focus();
    act().focus();
    screen.getByTestId("page").setAttribute("inert", "");
    await user.keyboard("{Enter}");
    await tick();
    expect(onFocusReturn.mock.calls[0][0].target).toBeNull();
  });
});
