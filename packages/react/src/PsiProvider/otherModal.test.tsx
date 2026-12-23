import { act, render } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { Dialog } from "../Dialog/Dialog.js";
import { PsiProvider } from "./PsiProvider.js";
import { useAnnouncer } from "./useAnnouncer.js";
import type { Announcer } from "./useAnnouncer.js";

/** D190: another library's modal over a Psi Dialog. jsdom has no top layer, so
 * `:modal` is answered as `[open]`; what a browser exposes is in
 * apps/storybook/vr/announcer.interaction.spec.ts. */
let say: Announcer["announce"];
function Grab() {
  say = useAnnouncer().announce;
  return null;
}
const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms));
const regionsIn = (el: Element) => el.querySelectorAll("[data-psi-live-region]");
const textIn = (el: Element) => [...regionsIn(el)].map((r) => r.textContent).join("");

let outer: Element;
let theirs: HTMLDialogElement;
beforeEach(() => {
  vi.useFakeTimers();
  const all = Document.prototype.querySelectorAll;
  const up = Element.prototype.closest;
  vi.spyOn(Document.prototype, "querySelectorAll").mockImplementation(function (this: Document, q: string) {
    return all.call(this, q.replace(":modal", "[open]"));
  } as typeof all);
  vi.spyOn(Element.prototype, "closest").mockImplementation(function (this: Element, q: string) {
    return up.call(this, q.replace(":modal", "[open]"));
  } as typeof up);
  render(<PsiProvider><Grab /><Dialog open title="Outer" onClose={() => {}}>Outer</Dialog></PsiProvider>);
  outer = document.querySelector("dialog")!;
  theirs = document.body.appendChild(document.createElement("dialog"));
  theirs.append(document.createElement("button"));
  theirs.showModal();
  theirs.querySelector("button")!.focus();
});
afterEach(() => {
  theirs.remove();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

it("a line goes into it, 100ms after its regions do", () => {
  act(() => say("Saved"));
  wait(100);
  expect(regionsIn(theirs)).toHaveLength(2);
  expect(textIn(theirs)).toBe("");
  wait(100);
  expect(textIn(theirs)).toBe("Saved");
});

it("when it closes while the line waits, the line waits again for the regions of the dialog below", () => {
  act(() => say("Saved"));
  wait(100);
  theirs.close();
  wait(100);
  expect(regionsIn(outer)).toHaveLength(2);
  expect(textIn(outer)).toBe("");
  wait(100);
  expect(textIn(outer)).toBe("Saved");
});

it("when it empties itself, the line is still said there", () => {
  act(() => say("One"));
  wait(200);
  wait(1000);
  theirs.replaceChildren(document.createElement("button"));
  theirs.querySelector("button")!.focus();
  act(() => say("Two"));
  wait(200);
  expect(textIn(theirs)).toBe("Two");
});
