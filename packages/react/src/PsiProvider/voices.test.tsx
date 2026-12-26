import { useState } from "react";
import type { ReactElement, ReactNode } from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Combobox } from "../Combobox/Combobox.js";
import { CursorPagination } from "../CursorPagination/CursorPagination.js";
import { Dialog } from "../Dialog/Dialog.js";
import { Field } from "../Field/Field.js";
import { Input } from "../Input/Input.js";
import { Pagination } from "../Pagination/Pagination.js";
import { Select } from "../Select/Select.js";
import { Textarea } from "../Textarea/Textarea.js";
import { Announcement } from "../Toast/Announcement.js";
import { Toast } from "../Toast/Toast.js";
import { ToastProvider } from "../Toast/ToastProvider.js";
import { ToastRegion } from "../Toast/ToastRegion.js";
import { useToast } from "../Toast/useToast.js";
import type { ToastHandle } from "../Toast/useToast.js";
import { PointTooltip } from "../Tooltip/PointTooltip.js";
import { PsiProvider } from "./PsiProvider.js";
import { useAnnouncer } from "./useAnnouncer.js";

const LIVE = '[aria-live], [role="status"], [role="alert"], [role="log"]';
/** Live regions other than the provider's own. */
const ownRegions = () => [...document.querySelectorAll(LIVE)].filter((el) => !el.hasAttribute("data-psi-live-region"));
const said = (politeness = "polite", root: ParentNode = document) =>
  [...root.querySelectorAll(`[data-psi-live-region][aria-live="${politeness}"] > *`)].map((el) => el.textContent);
const wait = async (ms = 100) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)));

beforeEach(() => void vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

type VoiceProps = { announce?: boolean };

/** As a user does: the arrow has focus when it is pressed. */
function turnPage(name: string) {
  const arrow = screen.getByRole("button", { name });
  arrow.focus();
  fireEvent.click(arrow);
}

/** Each component, how to make it speak once, and what it then says. */
const voices: [string, (props: VoiceProps) => ReactElement, () => void, string][] = [
  [
    "Combobox",
    (props) => <Combobox aria-label="City" options={[{ value: "p", label: "Paris" }, { value: "r", label: "Rome" }]} {...props} />,
    () => fireEvent.click(screen.getByRole("button", { name: "Show options" })),
    "2 results",
  ],
  [
    "Select",
    function Loads(props) {
      const [loading, setLoading] = useState(false);
      return (
        <>
          <Select aria-label="Plan" loading={loading} {...props}><option value="a">A</option></Select>
          <button onClick={() => setLoading(true)}>Load</button>
        </>
      );
    } as (props: VoiceProps) => ReactElement,
    () => {
      screen.getByRole("combobox").focus();
      fireEvent.click(screen.getByText("Load"));
    },
    "Loading…",
  ],
  [
    "Textarea",
    (props) => <Textarea aria-label="Note" maxLength={10} softLimit {...props} />,
    () => {
      fireEvent.change(screen.getByRole("textbox"), { target: { value: "0123456789ab" } });
      act(() => void vi.advanceTimersByTime(1000));
    },
    "2 characters over the limit of 10",
  ],
  [
    "PointTooltip",
    function Points({ announce }) {
      const [text, setText] = useState("");
      return (
        <>
          <PointTooltip open x={0} y={0} announce={text} liveRegion={announce}>Tip</PointTooltip>
          <button onClick={() => setText("May: 12")}>Move</button>
        </>
      );
    } as (props: VoiceProps) => ReactElement,
    () => fireEvent.click(screen.getByText("Move")),
    "May: 12",
  ],
  [
    "Pagination",
    function Pages(props) {
      const [page, setPage] = useState(1);
      return <Pagination page={page} pageCount={12} onPageChange={setPage} {...props} />;
    } as (props: VoiceProps) => ReactElement,
    () => turnPage("Next page"),
    "Page 2 of 12",
  ],
  [
    "CursorPagination",
    function Cursor(props) {
      const [page, setPage] = useState(1);
      return (
        <CursorPagination page={page} hasPrevious={page > 1} hasNext onPrevious={() => setPage(page - 1)} onNext={() => setPage(page + 1)} {...props} />
      );
    } as (props: VoiceProps) => ReactElement,
    () => turnPage("Next"),
    "Page 2",
  ],
];

describe.each(voices)("%s and the announcer (D180)", (_name, Voice, speak, line) => {
  it("without a provider speaks through a region of its own", async () => {
    render(<Voice />);
    expect(ownRegions()).toHaveLength(1);
    speak();
    await wait();
    expect(ownRegions()[0]).toHaveTextContent(line);
  });

  it("under a provider has no region, and its line is said there once", async () => {
    const onAnnounce = vi.fn();
    render(<PsiProvider onAnnounce={onAnnounce}><Voice /></PsiProvider>);
    expect(ownRegions()).toEqual([]);
    speak();
    await wait();
    expect(said()).toEqual([line]);
    expect(onAnnounce).toHaveBeenCalledExactlyOnceWith(line, { politeness: "polite" });
  });

  it("with the provider off is silent, and hands its line over", async () => {
    const onAnnounce = vi.fn();
    render(<PsiProvider announce={false} onAnnounce={onAnnounce}><Voice /></PsiProvider>);
    speak();
    await wait();
    expect(document.querySelectorAll(LIVE)).toHaveLength(0);
    expect(onAnnounce).toHaveBeenCalledExactlyOnceWith(line, { politeness: "polite" });
  });

  it("its own true wins over a provider that is off", async () => {
    const onAnnounce = vi.fn();
    render(<PsiProvider announce={false} onAnnounce={onAnnounce}><Voice announce /></PsiProvider>);
    speak();
    await wait();
    expect(ownRegions()).toHaveLength(1);
    expect(ownRegions()[0]).toHaveTextContent(line);
    expect(onAnnounce).not.toHaveBeenCalled();
  });

  it("its own false wins over a provider that is on", async () => {
    const onAnnounce = vi.fn();
    render(<PsiProvider onAnnounce={onAnnounce}><Voice announce={false} /></PsiProvider>);
    speak();
    await wait();
    expect(ownRegions()).toEqual([]);
    expect(said()).toEqual([]);
    expect(onAnnounce).not.toHaveBeenCalled();
  });
});

describe("PointTooltip's onAnnounce (D180)", () => {
  const Tip = (props: { announce?: string; liveRegion?: boolean; onAnnounce?: (line: string) => void }) => (
    <PointTooltip open x={0} y={0} {...props}>Tip</PointTooltip>
  );

  it("gets each new line, and neither the first one nor silence", () => {
    const onAnnounce = vi.fn();
    const { rerender } = render(<Tip liveRegion={false} announce="April: 9" onAnnounce={onAnnounce} />);
    expect(document.querySelectorAll(LIVE)).toHaveLength(0);
    expect(onAnnounce).not.toHaveBeenCalled();
    for (const announce of ["May: 12", "May: 12", "", "May: 12"]) {
      rerender(<Tip liveRegion={false} announce={announce} onAnnounce={onAnnounce} />);
    }
    expect(onAnnounce.mock.calls).toEqual([["May: 12"], ["May: 12"]]);
  });

  it("a new line takes the place of the last one", async () => {
    const { rerender } = render(<PsiProvider><Tip announce="" /></PsiProvider>);
    rerender(<PsiProvider><Tip announce="May: 12" /></PsiProvider>);
    await wait();
    rerender(<PsiProvider><Tip announce="June: 14" /></PsiProvider>);
    await wait();
    expect(said()).toEqual(["June: 14"]);
    rerender(<PsiProvider><Tip announce="" /></PsiProvider>);
    expect(said()).toEqual([]);
  });
});

describe("Combobox's onAnnounce (D180)", () => {
  it("is still called under a provider", async () => {
    const onAnnounce = vi.fn();
    render(<PsiProvider><Combobox aria-label="City" options={[]} onAnnounce={onAnnounce} /></PsiProvider>);
    fireEvent.click(screen.getByRole("button", { name: "Show options" }));
    await wait();
    expect(onAnnounce).toHaveBeenCalledExactlyOnceWith("No options", "no-options");
    expect(said()).toEqual(["No options"]);
  });

  it("a list that closes takes its line back", async () => {
    render(<PsiProvider><Combobox aria-label="City" options={[]} /></PsiProvider>);
    fireEvent.click(screen.getByRole("button", { name: "Show options" }));
    fireEvent.click(screen.getByRole("button", { name: "Show options" }));
    await wait();
    expect(said()).toEqual([]);
  });
});

describe("Field and the announcer (D180)", () => {
  const Form = ({ error, announce }: { error?: ReactNode; announce?: boolean }) => (
    <Field label="Amount" error={error} announce={announce}><Input /></Field>
  );
  const errorLine = () => document.querySelector("[data-psi-field-error]")!;

  it("keeps the error line as its live region, and the provider only reports it", async () => {
    const onAnnounce = vi.fn();
    const { rerender } = render(<PsiProvider onAnnounce={onAnnounce}><Form /></PsiProvider>);
    rerender(<PsiProvider onAnnounce={onAnnounce}><Form error="Too high" /></PsiProvider>);
    await wait();
    expect(errorLine()).toHaveAttribute("aria-live", "polite");
    expect(said()).toEqual([]);
    expect(onAnnounce).toHaveBeenCalledExactlyOnceWith("Too high", { politeness: "polite" });
  });

  it("is switched off by the provider, which gets each change of the text", () => {
    const onAnnounce = vi.fn();
    const at = (error?: ReactNode) => <PsiProvider announce={false} onAnnounce={onAnnounce}><Form error={error} /></PsiProvider>;
    const { rerender } = render(at("Too high"));
    expect(errorLine()).not.toHaveAttribute("aria-live");
    expect(errorLine()).not.toHaveAttribute("aria-atomic");
    // On the page from the start: a live region does not say that either.
    expect(onAnnounce).not.toHaveBeenCalled();
    rerender(at(<>Too <b>low</b></>));
    rerender(at(<>Too <b>low</b></>));
    rerender(at());
    rerender(at(<><p>First.</p><p>Second.</p></>));
    expect(onAnnounce.mock.calls.map(([line]) => line)).toEqual(["Too low", "First. Second."]);
  });

  it("its own announce wins both ways", () => {
    const onAnnounce = vi.fn();
    const at = (announce: boolean, error?: string) => (
      <PsiProvider announce={!announce} onAnnounce={onAnnounce}><Form announce={announce} error={error} /></PsiProvider>
    );
    const { rerender } = render(at(true));
    rerender(at(true, "Too high"));
    expect(errorLine()).toHaveAttribute("aria-live", "polite");
    rerender(at(false, "Too low"));
    expect(errorLine()).not.toHaveAttribute("aria-live");
    expect(onAnnounce).not.toHaveBeenCalled();
  });
});

describe("toasts and the announcer (D180)", () => {
  let toast: ToastHandle;
  const Grab = () => {
    toast = useToast();
    return null;
  };
  const dialog = <Dialog open onClose={() => {}} title="T">Body</Dialog>;
  const inDialog = (politeness?: string) => said(politeness, document.querySelector("dialog")!);

  it("under a provider the toast region is no live region, and each toast is said once", async () => {
    const onAnnounce = vi.fn();
    render(<PsiProvider onAnnounce={onAnnounce}><ToastProvider><Grab /></ToastProvider></PsiProvider>);
    expect(ownRegions()).toEqual([]);
    expect(document.querySelector("[data-psi-toast-region]")).toHaveAttribute("role", "region");
    act(() => void toast.show({ variant: "danger", message: <>Upload <b>failed</b></>, action: <button>Retry</button> }));
    await act(async () => {});
    act(() => void toast.announce("Row 12 updated"));
    await wait();
    expect(said("assertive")).toEqual(["Error: Upload failed Retry"]);
    expect(said()).toEqual(["Row 12 updated"]);
    expect(onAnnounce.mock.calls).toEqual([
      ["Error: Upload failed Retry", { politeness: "assertive" }],
      ["Row 12 updated", { politeness: "polite" }],
    ]);
  });

  it("with the provider off nothing is live, and each toast is handed over", async () => {
    const onAnnounce = vi.fn();
    render(<PsiProvider announce={false} onAnnounce={onAnnounce}><ToastProvider><Grab /></ToastProvider></PsiProvider>);
    act(() => void toast.show({ variant: "success", message: "Saved" }));
    await wait();
    expect(document.querySelectorAll(LIVE)).toHaveLength(0);
    expect(onAnnounce).toHaveBeenCalledExactlyOnceWith("Success: Saved", { politeness: "polite" });
  });

  it("a toast that is taken back before it is said is not said", async () => {
    render(<PsiProvider><ToastProvider><Grab /></ToastProvider></PsiProvider>);
    let id = "";
    act(() => void (id = toast.show({ message: "Saving" })));
    await wait(50);
    act(() => toast.dismiss(id));
    await wait();
    expect(said()).toEqual([]);
  });

  it("a toast composed by hand is said, again when its text changes, but not one there from the start", async () => {
    const at = (text: string) => (
      <PsiProvider><ToastRegion><Toast>First</Toast><Announcement politeness="assertive">{text}</Announcement></ToastRegion></PsiProvider>
    );
    const { rerender } = render(at("10%"));
    await wait();
    expect(said()).toEqual([]);
    expect(said("assertive")).toEqual([]);
    for (const text of ["Upload not finished", "Upload finished"]) {
      rerender(at(text));
      await wait();
      expect(said("assertive")).toEqual([text]);
    }
  });

  it("without a provider the regions are as they were, and nothing is added to the page", () => {
    render(<ToastProvider><Grab /></ToastProvider>);
    act(() => void toast.show({ message: "Saved" }));
    expect(screen.getByRole("status", { hidden: true })).toHaveTextContent("Saved");
    expect(screen.getByRole("alert", { hidden: true })).toBeEmptyDOMElement();
    expect(document.querySelectorAll("[data-psi-live-region]")).toHaveLength(0);
  });

  it("without a provider a toast and an announcement are said in the open dialog", async () => {
    render(<ToastProvider><Grab />{dialog}</ToastProvider>);
    act(() => void toast.show({ variant: "danger", message: "Not saved" }));
    act(() => void toast.announce("Row 12 updated"));
    await wait();
    expect(inDialog("assertive")).toEqual(["Error: Not saved"]);
    expect(inDialog()).toEqual(["Row 12 updated"]);
  });

  it("without a provider a toast raised just before the dialog closes is said on the page, once it has", async () => {
    const at = (open: boolean) => (
      <ToastProvider><Grab /><Dialog open={open} onClose={() => {}} title="T">Body</Dialog></ToastProvider>
    );
    const { rerender } = render(at(true));
    act(() => void toast.show({ message: "Saved" }));
    await wait(20);
    rerender(at(false));
    await wait();
    expect(said()).toEqual(["Saved"]);
    expect(inDialog()).toEqual([]);
    await wait(2000);
    expect(document.querySelectorAll("[data-psi-live-region]")).toHaveLength(0);
  });

  it("without a provider a toast raised as a dialog opens is said once when the app moves the region into it (D202)", async () => {
    const at = (open: boolean) => (
      <>
        <ToastRegion>{open && <Toast>Order filled</Toast>}</ToastRegion>
        <Dialog open={open} onClose={() => {}} title="T">Body</Dialog>
      </>
    );
    const { rerender } = render(at(false));
    const region = screen.getByRole("region", { hidden: true });
    const home = region.parentElement!;
    rerender(at(true));
    // Psi has heard of the toast, and has not written its copy yet.
    await wait(20);
    document.querySelector("dialog")!.append(region);
    await wait(100);
    expect(inDialog()).toEqual([]);
    expect(region).toHaveTextContent("Order filled");
    // The next one is the region's own to say, too.
    await wait(2000);
    expect(inDialog()).toEqual([]);
    home.prepend(region); // where React looks for it
  });

  it("a toast that only loses text is not said again", async () => {
    const onAnnounce = vi.fn();
    const at = (action: boolean) => (
      <PsiProvider onAnnounce={onAnnounce}>
        <ToastRegion>{[<Toast key="a" action={action && <button>Retry</button>}>Upload failed</Toast>]}</ToastRegion>
      </PsiProvider>
    );
    const { rerender } = render(<PsiProvider onAnnounce={onAnnounce}><ToastRegion>{[]}</ToastRegion></PsiProvider>);
    rerender(at(true));
    await wait();
    rerender(at(false));
    await wait();
    expect(onAnnounce.mock.calls.map(([line]) => line)).toEqual(["Upload failed Retry"]);
  });

  it("an action that turns into a silent icon does not say the toast again", async () => {
    const onAnnounce = vi.fn();
    const at = (action?: ReactNode) => (
      <PsiProvider onAnnounce={onAnnounce}><ToastRegion>{action ? <Toast action={action}>Failed</Toast> : null}</ToastRegion></PsiProvider>
    );
    const { rerender } = render(at());
    for (const action of [<button key="b">Retry</button>, <svg key="s" aria-hidden="true" />]) {
      rerender(at(action));
      await wait();
    }
    expect(onAnnounce.mock.calls.map(([line]) => line)).toEqual(["Failed Retry"]);
  });

  it("removing the last toast does not say the text that stood beside it", async () => {
    const onAnnounce = vi.fn();
    const at = (shown: boolean) => (
      <PsiProvider onAnnounce={onAnnounce}><ToastRegion><section><p>Uploads</p>{shown && <Toast>One</Toast>}</section></ToastRegion></PsiProvider>
    );
    const { rerender } = render(at(true));
    rerender(at(false));
    await wait();
    expect(onAnnounce).not.toHaveBeenCalled();
  });

  it("each of several toasts under one wrapper is said by itself, and plain text too", async () => {
    const onAnnounce = vi.fn();
    const at = (toasts: string[], text = "") => (
      <PsiProvider onAnnounce={onAnnounce}>
        <ToastRegion><div>{toasts.map((t) => <Toast key={t}>{t}</Toast>)}</div>{text}</ToastRegion>
      </PsiProvider>
    );
    const { rerender } = render(at([]));
    for (const next of [at(["one"]), at(["one", "two"]), at(["one"]), at(["one"], "Plain")]) {
      rerender(next);
      await wait();
    }
    expect(onAnnounce.mock.calls.map(([line]) => line)).toEqual(["one", "two", "Plain"]);
  });

  it("without a provider a toast region inside the dialog speaks for itself", async () => {
    render(<Dialog open onClose={() => {}} title="T"><ToastProvider><Grab /></ToastProvider></Dialog>);
    act(() => void toast.show({ message: "Saved" }));
    await wait();
    expect(screen.getByRole("status", { hidden: true })).toHaveTextContent("Saved");
    expect(said()).toEqual([]);
  });

  it("without a provider a toast from before the dialog is not said again in it", async () => {
    const at = (open: boolean) => <ToastProvider><Grab />{open && dialog}</ToastProvider>;
    const { rerender } = render(at(false));
    act(() => void toast.show({ message: "Saved" }));
    await act(async () => {});
    rerender(at(true));
    await wait();
    expect(inDialog()).toEqual([]);
  });
});

describe("a provider that speaks inside one that does not (D180)", () => {
  it("has regions of its own", async () => {
    let announce!: (line: string) => void;
    const Grab = () => {
      announce = useAnnouncer().announce;
      return null;
    };
    render(<PsiProvider announce={false}><PsiProvider announce><Grab /></PsiProvider></PsiProvider>);
    act(() => announce("Heard"));
    await wait();
    expect(said()).toEqual(["Heard"]);
  });
});

describe("a provider in a modal that is not Psi's (D180)", () => {
  it("has regions there when `announce` is set on it", async () => {
    let announce!: (line: string) => void;
    const Grab = () => {
      announce = useAnnouncer().announce;
      return null;
    };
    render(<PsiProvider><div data-testid="modal"><PsiProvider announce><Grab /></PsiProvider></div></PsiProvider>);
    act(() => announce("Heard"));
    await wait();
    expect(said("polite", screen.getByTestId("modal"))).toEqual(["Heard"]);
    expect(said()).toEqual(["Heard"]);
  });
});

describe("a Combobox under a provider (D180)", () => {
  const open = () => fireEvent.click(screen.getByRole("button", { name: "Show options" }));

  it("says a message that changes with the text each time", async () => {
    const onAnnounce = vi.fn();
    function Search() {
      const [text, setText] = useState("");
      return <Combobox aria-label="City" options={[]} filter={false} onInputChange={setText} emptyMessage={`No match for ${text}`} />;
    }
    render(<PsiProvider onAnnounce={onAnnounce}><Search /></PsiProvider>);
    for (const value of ["x", "xy"]) {
      fireEvent.change(screen.getByRole("combobox"), { target: { value } });
      await wait();
    }
    expect(onAnnounce.mock.calls.map(([line]) => line)).toEqual(["No match for x", "No match for xy"]);
    expect(said()).toEqual(["No match for xy"]);
  });

  it("says the same message once when only its reason changes", async () => {
    const onAnnounce = vi.fn();
    render(<PsiProvider onAnnounce={onAnnounce}><Combobox aria-label="City" options={[]} emptyMessage="No results" /></PsiProvider>);
    open();
    await wait();
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "x" } });
    await wait();
    expect(onAnnounce).toHaveBeenCalledTimes(1);
  });

  it("takes its line along when it is removed", async () => {
    const { rerender } = render(<PsiProvider><Combobox aria-label="City" options={[]} /></PsiProvider>);
    open();
    await wait(50);
    rerender(<PsiProvider />);
    await wait();
    expect(said()).toEqual([]);
  });
});

describe("a <label> around the control (D180)", () => {
  const options = <option value="a">A</option>;

  it("warns for a Combobox, and for a Select with its own live region", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    render(<label>City <Combobox options={[]} /></label>);
    expect(warn).toHaveBeenLastCalledWith(expect.stringContaining("Psi Combobox: it is inside a <label>"));
    render(<label>Plan <Select loading={false}>{options}</Select></label>);
    expect(warn).toHaveBeenLastCalledWith(expect.stringContaining("Psi Select: it is inside a <label>"));
    expect(warn).toHaveBeenCalledTimes(2);
  });

  it("does not warn when nothing unwanted joins the name", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    render(<label>Plan <Select>{options}</Select></label>);
    render(<PsiProvider><label>Plan <Select loading>{options}</Select></label></PsiProvider>);
    render(<label>City <Combobox aria-label="City" options={[]} /></label>);
    render(<Field label="City"><Combobox options={[]} /></Field>);
    expect(warn).not.toHaveBeenCalled();
    expect(screen.getAllByRole("combobox", { name: "Plan" })).toHaveLength(2);
  });
});

describe("the pagers under a provider (D182)", () => {
  function Pages({ onAnnounce }: { onAnnounce: (line: ReactNode) => void }) {
    const [page, setPage] = useState(1);
    return (
      <PsiProvider announce={false} onAnnounce={onAnnounce}>
        <Pagination page={page} pageCount={3} onPageChange={setPage} />
        <button>Elsewhere</button>
      </PsiProvider>
    );
  }

  it("say nothing when the page changed another way, or focus went elsewhere", async () => {
    const onAnnounce = vi.fn();
    render(<Pages onAnnounce={onAnnounce} />);
    fireEvent.click(screen.getByRole("button", { name: "2" }));
    await wait();
    // The last page: Next is disabled and focus goes to "3", which speaks for itself.
    turnPage("Next page");
    await wait();
    expect(screen.getByRole("button", { name: "3" })).toHaveFocus();
    expect(onAnnounce).not.toHaveBeenCalled();
  });

  it("take a line back when focus leaves before it is said", async () => {
    const at = (page: number) => (
      <PsiProvider>
        <Pagination page={page} pageCount={9} onPageChange={() => {}} />
        <button>Elsewhere</button>
      </PsiProvider>
    );
    const { rerender } = render(at(1));
    turnPage("Next page");
    rerender(at(2));
    act(() => screen.getByText("Elsewhere").focus());
    await wait();
    expect(said()).toEqual([]);
    // The same steps with focus left alone do say it.
    turnPage("Next page");
    rerender(at(3));
    await wait();
    expect(said()).toEqual(["Page 3 of 9"]);
  });
});
