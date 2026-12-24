import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type * as GenerateModule from "@handamade/psi-tokens/generate";

// Same rationale as theme.test.ts / Header.test.ts: batch act() synchronously.
declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean;
}
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

// Wrapped, not replaced: the real derivation still runs (the console's
// rendered output depends on it), but every call is now counted — the only
// way, from outside the component, to prove "selected the other solved
// member" rather than "reran the solver".
vi.mock("@handamade/psi-tokens/generate", async (importOriginal) => {
  const actual = await importOriginal<typeof GenerateModule>();
  return { ...actual, deriveTheme: vi.fn(actual.deriveTheme) };
});

import { ThemeConsole } from "../home/ThemeConsole";
import { BRAND_KEY, useModePref, type Mode } from "../theme";
import { deriveTheme } from "@handamade/psi-tokens/generate";

const deriveThemeSpy = deriveTheme as unknown as ReturnType<typeof vi.fn>;

const PROMPT = "midnight fintech, confident and calm";

beforeEach(() => {
  localStorage.clear();
  deriveThemeSpy.mockClear();
  // jsdom has no real matchMedia. The console's `log()` checks
  // prefers-reduced-motion on every transcript line; forcing it "on" here
  // replaces the 90ms typewriter stagger with an immediate microtask, so
  // tests don't need real timers to observe the console settle. Only that
  // query matches: useModePref also asks prefers-color-scheme, and "dark"
  // there would make the starting mode depend on the stub.
  vi.stubGlobal(
    "matchMedia",
    vi.fn((query: string) => ({
      matches: query.includes("prefers-reduced-motion"),
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
    })) as unknown as typeof matchMedia,
  );
});

// Tracks every root `mount()` creates so afterEach can force-unmount them —
// a failed assertion skips a test's own manual `unmount()` call, and without
// this an earlier test's leftover container/effects (and #brand-prompt id)
// stick around in the DOM and break the *next* test's element lookups, which
// reads as that next test being broken when it is really just pollution.
const mounted: Array<() => void> = [];

afterEach(() => {
  while (mounted.length > 0) mounted.pop()!();
  const style = document.documentElement.style;
  for (const name of Array.from(style).filter((n) => n.startsWith("--psi-"))) {
    style.removeProperty(name);
  }
  delete document.documentElement.dataset.psiCustom;
  delete document.documentElement.dataset.psiTheme;
  vi.unstubAllGlobals();
});

/** Same hand-rolled renderHook/mount pattern as theme.test.ts and
 * Header.test.ts — apps/site does not depend on @testing-library/react and
 * this task must not add one. */
function mount(node: ReturnType<typeof createElement>) {
  const container = document.createElement("div");
  document.body.appendChild(container);
  let root: Root;
  act(() => {
    root = createRoot(container);
    root.render(node);
  });
  let unmounted = false;
  const unmount = () => {
    if (unmounted) return; // idempotent: afterEach may also call this
    unmounted = true;
    act(() => {
      root.unmount();
    });
    container.remove();
  };
  mounted.push(unmount);
  return { container, unmount };
}

/** Flushes the microtask queue. Every promise `derive()` awaits internally —
 * the local application, the (stubbed) fetch, and each transcript log line
 * under forced-reduced-motion — resolves in a handful of microtask ticks
 * with no real timer involved, so a generous fixed number of hops is enough
 * to let the whole chain settle inside a single `act()`. */
async function flush(times = 30) {
  for (let i = 0; i < times; i++) {
    await Promise.resolve();
  }
}

function submit(container: HTMLElement, prompt: string) {
  const input = container.querySelector<HTMLInputElement>("#brand-prompt")!;
  input.value = prompt;
  const form = container.querySelector<HTMLFormElement>(".console-prompt")!;
  form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
}

function findResetButton(container: HTMLElement) {
  return [...container.querySelectorAll("button")].find(
    (b) => b.textContent?.trim() === "reset",
  );
}

function inlineStyleText() {
  return document.documentElement.getAttribute("style") ?? "";
}

describe("ThemeConsole — reset", () => {
  it("clears the brand and the applied properties, but keeps the mode", async () => {
    // The remote leg is irrelevant to this test and must not add a second
    // brand application — fail it fast so only the local derivation lands.
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));

    const { container, unmount } = mount(createElement(ThemeConsole));

    await act(async () => {
      submit(container, PROMPT);
      await flush();
    });

    // A brand landed: some --psi-* custom property is on <html>, and the
    // console's own reset control appeared (it renders only when a brand is
    // applied).
    expect(inlineStyleText()).toMatch(/--psi-/);
    expect(findResetButton(container), "reset control did not appear after deriving").toBeDefined();
    const modeAfterDerive = document.documentElement.dataset.psiTheme;
    expect(modeAfterDerive, "derive should have painted a mode").toBeDefined();

    await act(async () => {
      findResetButton(container)!.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });

    // The applied properties are gone...
    expect(inlineStyleText()).not.toMatch(/--psi-/);
    expect(document.documentElement.dataset.psiCustom).toBeUndefined();
    // ...the reset control itself is gone (brand is back to null)...
    expect(findResetButton(container)).toBeUndefined();
    // ...but the mode — the whole-page decision reset must not touch — is
    // exactly what it was a moment ago. handleReset never paints a mode.
    expect(document.documentElement.dataset.psiTheme).toBe(modeAfterDerive);

    unmount();
  });
});

describe("ThemeConsole — mode toggle", () => {
  it("selects the other solved member on a mode swap, without re-deriving", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));

    // The site chrome's mode control is another useModePref instance; a
    // sibling probe stands in for it. Its ephemeral setter paints the mode
    // and broadcasts MODE_EVENT, which the console follows.
    let setMode!: (m: Mode) => void;
    function Probe() {
      setMode = useModePref()[3];
      return null;
    }
    mount(createElement(Probe));
    const { container, unmount } = mount(createElement(ThemeConsole));

    await act(async () => {
      submit(container, PROMPT);
      await flush();
    });

    expect(deriveThemeSpy).toHaveBeenCalledTimes(1);
    const propsAtInitialMode = inlineStyleText();
    expect(propsAtInitialMode).toMatch(/--psi-/);

    await act(async () => {
      setMode(document.documentElement.dataset.psiTheme === "dark" ? "light" : "dark");
      await flush();
    });

    // No second solver run: the pair derived up front already holds both
    // members, so swapping mode is a lookup, not a re-derivation.
    expect(deriveThemeSpy).toHaveBeenCalledTimes(1);

    // ...and the swap must have actually done something, or the call-count
    // assertion above proves nothing (it would also hold for a toggle that
    // silently did nothing at all).
    const propsAtOtherMode = inlineStyleText();
    expect(propsAtOtherMode).toMatch(/--psi-/);
    expect(propsAtOtherMode).not.toBe(propsAtInitialMode);

    unmount();
  });
});

describe("ThemeConsole — mount-restore self-heal", () => {
  it("clears a stored vector that no longer derives, instead of bricking every future mount", async () => {
    // readStoredBrand only validates the vector's SHAPE (isBrandVector) —
    // it cannot prove the vector still derives. Seed a shape-valid vector,
    // then make deriveTheme itself throw on the mount-restore call, as it
    // would if a solver change could no longer clear AA for this hue.
    const storedVector = {
      hue: 40,
      chroma: "vivid",
      mode: "dark",
      radius: 12,
      name: "stale-vector",
    };
    localStorage.setItem(
      BRAND_KEY,
      JSON.stringify({ vector: storedVector, caches: { light: {}, dark: { "--psi-fg-primary": "#000000" } } }),
    );
    deriveThemeSpy.mockImplementationOnce(() => {
      throw new Error("solver: no longer clears AA for this hue");
    });
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));

    // The bug this guards: without a try/catch around the mount-restore
    // deriveTheme call, this throw would propagate out of the effect and
    // crash the render entirely — mount() itself would throw, since nothing
    // catches it upstream (no error boundary in this harness, matching
    // production's App).
    const { container, unmount } = mount(createElement(ThemeConsole));
    await act(async () => {
      await flush();
    });

    // The page rendered — the crash the missing try/catch would have caused
    // did not happen.
    expect(container.querySelector(".console-prompt")).not.toBeNull();
    // The un-derivable brand was cleared, exactly like a shape-invalid one:
    // no reset control (brand is null), no leftover custom properties, and
    // the stored key itself is gone so the NEXT mount doesn't throw again.
    expect(findResetButton(container)).toBeUndefined();
    expect(inlineStyleText()).not.toMatch(/--psi-/);
    expect(localStorage.getItem(BRAND_KEY)).toBeNull();

    unmount();
  });
});

describe("ThemeConsole — the generation guard", () => {
  it("discards a stale response that resolves after a reset", async () => {
    let resolveFetch!: (value: { status: number; json: () => Promise<unknown> }) => void;
    const pendingResponse = new Promise<{ status: number; json: () => Promise<unknown> }>(
      (resolve) => {
        resolveFetch = resolve;
      },
    );
    vi.stubGlobal("fetch", vi.fn(() => pendingResponse));

    const { container, unmount } = mount(createElement(ThemeConsole));

    await act(async () => {
      submit(container, PROMPT);
      await flush();
    });

    // The local leg landed while the remote request is still in flight —
    // one deriveTheme call so far, and the reset control is present.
    expect(deriveThemeSpy).toHaveBeenCalledTimes(1);
    expect(findResetButton(container)).toBeDefined();

    // Reset before the (still-pending) remote response arrives. This bumps
    // the generation counter and must invalidate the in-flight request.
    await act(async () => {
      findResetButton(container)!.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    expect(findResetButton(container)).toBeUndefined();
    expect(inlineStyleText()).not.toMatch(/--psi-/);

    // The stale response "arrives" now, with a distinct, otherwise-valid
    // vector — distinguishable from the local one if it were (wrongly)
    // applied.
    const staleVector = {
      hue: 40,
      chroma: "vivid",
      mode: "dark",
      radius: 12,
      name: "stale-vector",
    };
    await act(async () => {
      resolveFetch({ status: 200, json: async () => staleVector });
      await flush();
    });

    // The Critical bug from Task 10's review: this must never apply. No
    // second deriveTheme call, no custom properties reapplied, no reset
    // control reappearing (brand must still be null).
    expect(deriveThemeSpy).toHaveBeenCalledTimes(1);
    expect(inlineStyleText()).not.toMatch(/--psi-/);
    expect(document.documentElement.dataset.psiCustom).toBeUndefined();
    expect(findResetButton(container)).toBeUndefined();

    unmount();
  });
});

function transcriptLines(container: HTMLElement) {
  return [...container.querySelectorAll(".console-transcript p")].map(
    (p) => p.textContent ?? "",
  );
}

describe("ThemeConsole — the transcript", () => {
  it("starts each derive with a fresh transcript", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ status: 204 }));
    const { container, unmount } = mount(createElement(ThemeConsole));

    await act(async () => {
      submit(container, PROMPT);
      await flush();
    });
    const first = transcriptLines(container);
    expect(first.length).toBeGreaterThan(0);

    await act(async () => {
      submit(container, PROMPT);
      await flush();
    });

    // The same brief derives the same theme, so the second run's lines are
    // the first run's: shown once, not appended below them.
    expect(transcriptLines(container)).toEqual(first);

    unmount();
  });

  it("says the art director is off when the server has no key (204)", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ status: 204 }));
    const { container, unmount } = mount(createElement(ThemeConsole));

    await act(async () => {
      submit(container, PROMPT);
      await flush();
    });

    const last = transcriptLines(container).at(-1);
    expect(last).toMatch(/art director off/);
    expect(last).not.toMatch(/unreachable/);

    unmount();
  });

  it.each([
    ["a 502", () => vi.fn().mockResolvedValue({ status: 502 })],
    ["a network failure", () => vi.fn().mockRejectedValue(new Error("offline"))],
  ])("says the art director is unreachable after %s", async (_name, makeFetch) => {
    vi.stubGlobal("fetch", makeFetch());
    const { container, unmount } = mount(createElement(ThemeConsole));

    await act(async () => {
      submit(container, PROMPT);
      await flush();
    });

    expect(transcriptLines(container).at(-1)).toMatch(/art director unreachable/);

    unmount();
  });
});
