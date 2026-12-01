// D153: a dismissed tag that held focus hands it on, in D136's order.
import { describe, it, expect, vi } from "vitest";
import { Activity, StrictMode, useState } from "react";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Tag } from "./Tag.js";
import type { FocusReturnEvent } from "../internal/focus/focusReturn.js";

const flush = () => act(async () => { await Promise.resolve(); });

function Group({ initial, plain = [], list = false, onFocusReturn }: {
  initial: string[]; plain?: string[]; list?: boolean;
  onFocusReturn?: (e: FocusReturnEvent<"tag-removed">) => void;
}) {
  const [tags, setTags] = useState(initial);
  const items = tags.map((t) => (
    <Tag key={t} onDismiss={plain.includes(t) ? undefined : () => setTags((a) => a.filter((x) => x !== t))} onFocusReturn={onFocusReturn}>{t}</Tag>
  ));
  return (
    <>
      <input aria-label="Add city" />
      {list ? <ul>{items.map((i) => <li key={i.key}>{i}</li>)}</ul> : <div>{items}</div>}
      <button>After</button>
    </>
  );
}

describe("Tag focus after a dismiss (D153)", () => {
  it("moves to the tag now in its place", async () => {
    const user = userEvent.setup();
    render(<Group initial={["Berlin", "Paris", "Rome"]} />);
    screen.getByRole("button", { name: "Remove Paris" }).focus();
    await user.keyboard("{Enter}");
    await flush();
    expect(screen.getByRole("button", { name: "Remove Rome" })).toHaveFocus();
  });

  it("moves to the new last when the last tag goes", async () => {
    const user = userEvent.setup();
    render(<Group initial={["Berlin", "Paris"]} />);
    screen.getByRole("button", { name: "Remove Paris" }).focus();
    await user.keyboard("{Enter}");
    await flush();
    expect(screen.getByRole("button", { name: "Remove Berlin" })).toHaveFocus();
  });

  it("passes over tags with no dismiss button", async () => {
    const user = userEvent.setup();
    render(<Group initial={["Berlin", "Paris", "Rome"]} plain={["Rome"]} />);
    screen.getByRole("button", { name: "Remove Paris" }).focus();
    await user.keyboard("{Enter}");
    await flush();
    expect(screen.getByRole("button", { name: "Remove Berlin" })).toHaveFocus();
  });

  it("groups tags across the items of one list", async () => {
    const user = userEvent.setup();
    render(<Group list initial={["Berlin", "Paris"]} />);
    screen.getByRole("button", { name: "Remove Berlin" }).focus();
    await user.keyboard("{Enter}");
    await flush();
    expect(screen.getByRole("button", { name: "Remove Paris" })).toHaveFocus();
  });

  it("goes back where focus came from once no tag is left", async () => {
    const user = userEvent.setup();
    render(<Group initial={["Berlin"]} />);
    screen.getByRole("textbox", { name: "Add city" }).focus();
    await user.tab();
    expect(screen.getByRole("button", { name: "Remove Berlin" })).toHaveFocus();
    await user.keyboard("{Enter}");
    await flush();
    expect(screen.getByRole("textbox", { name: "Add city" })).toHaveFocus();
  });

  it("tells onFocusReturn, with target null when there is nowhere to go", async () => {
    const onFocusReturn = vi.fn();
    const user = userEvent.setup();
    render(<Group initial={["Berlin"]} onFocusReturn={onFocusReturn} />);
    screen.getByRole("button", { name: "Remove Berlin" }).focus();
    await user.keyboard("{Enter}");
    await flush();
    expect(onFocusReturn).toHaveBeenCalledTimes(1);
    expect(onFocusReturn.mock.calls[0]![0]).toMatchObject({ target: null, reason: "tag-removed" });
  });

  it("lets onFocusReturn take over", async () => {
    const user = userEvent.setup();
    render(<Group initial={["Berlin", "Paris"]} onFocusReturn={() => screen.getByRole("button", { name: "After" }).focus()} />);
    screen.getByRole("button", { name: "Remove Berlin" }).focus();
    await user.keyboard("{Enter}");
    await flush();
    expect(screen.getByRole("button", { name: "After" })).toHaveFocus();
  });

  it("lets onFocusReturn decline", async () => {
    const user = userEvent.setup();
    render(<Group initial={["Berlin", "Paris"]} onFocusReturn={(e) => e.preventDefault()} />);
    screen.getByRole("button", { name: "Remove Berlin" }).focus();
    await user.keyboard("{Enter}");
    await flush();
    expect(document.body).toHaveFocus();
  });

  it("does nothing when focus was not in the tag (a click that focuses nothing, as in Safari)", async () => {
    const onFocusReturn = vi.fn();
    render(<Group initial={["Berlin", "Paris"]} onFocusReturn={onFocusReturn} />);
    act(() => screen.getByRole("button", { name: "Remove Berlin" }).click());
    await flush();
    expect(onFocusReturn).not.toHaveBeenCalled();
    expect(document.body).toHaveFocus();
  });

  it("leaves focus the caller already moved", async () => {
    function Moves() {
      const [show, setShow] = useState(true);
      return (
        <>
          {show && <Tag onDismiss={() => { document.getElementById("after")!.focus(); setShow(false); }}>Berlin</Tag>}
          <Tag onDismiss={() => {}}>Paris</Tag>
          <button id="after">After</button>
        </>
      );
    }
    const user = userEvent.setup();
    render(<Moves />);
    screen.getByRole("button", { name: "Remove Berlin" }).focus();
    await user.keyboard("{Enter}");
    await flush();
    expect(screen.getByRole("button", { name: "After" })).toHaveFocus();
  });

  it("does nothing when the tag's layout effects are torn down but its element stays (Activity)", async () => {
    const onFocusReturn = vi.fn();
    const ui = (mode: "visible" | "hidden") => (
      <StrictMode>
        <Activity mode={mode}><Tag onDismiss={() => {}} onFocusReturn={onFocusReturn}>Berlin</Tag></Activity>
        <Tag onDismiss={() => {}}>Paris</Tag>
      </StrictMode>
    );
    const { rerender } = render(ui("visible"));
    screen.getByRole("button", { name: "Remove Berlin" }).focus();
    rerender(ui("hidden"));
    await flush();
    expect(onFocusReturn).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Remove Paris" })).not.toHaveFocus();
  });
});
