import { afterEach, describe, expect, it, vi } from "vitest";
import { closeTracked, showModalTracked, subscribeModals, topmostModal, topmostOpenModal } from "./modalStack.js";

/** jsdom has no top layer, so `:modal` is answered here by a class. That the
 * browser's own answer leads to the same is in announcer.interaction.spec.ts. */
const owner = { focusInitial: () => {}, settle: () => {}, hide: () => {}, reveal: () => {} };
const opened: HTMLDialogElement[] = [];

function dialog(kind: "psi" | "theirs"): HTMLDialogElement {
  const el = document.createElement("dialog");
  el.append(document.createElement("button"));
  document.body.append(el);
  if (kind === "theirs") el.showModal();
  if (kind === "psi") {
    showModalTracked(el, owner);
    opened.push(el);
  }
  el.classList.add("modal");
  return el;
}
const focusIn = (el: Element) => el.querySelector("button")!.focus();

function answerModal() {
  const all = Document.prototype.querySelectorAll;
  const up = Element.prototype.closest;
  vi.spyOn(Document.prototype, "querySelectorAll").mockImplementation(function (this: Document, q: string) {
    return all.call(this, q.replace(":modal", ".modal[open]"));
  } as typeof all);
  vi.spyOn(Element.prototype, "closest").mockImplementation(function (this: Element, q: string) {
    return up.call(this, q.replace(":modal", ".modal[open]"));
  } as typeof up);
}

afterEach(() => {
  for (const el of opened.splice(0)) closeTracked(el);
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

describe("topmostModal (D190)", () => {
  it("is null while no Psi dialog is open, whatever another library has open", () => {
    answerModal();
    dialog("theirs");
    expect(topmostModal()).toBeNull();
  });

  it("is Psi's dialog when it is the only one", () => {
    answerModal();
    expect(dialog("psi")).toBe(topmostModal());
  });

  it("is the one that holds focus", () => {
    answerModal();
    const psi = dialog("psi");
    const theirs = dialog("theirs");
    focusIn(theirs);
    expect(topmostModal()).toBe(theirs);
    focusIn(psi);
    expect(topmostModal()).toBe(psi);
    expect(topmostOpenModal()).toBe(psi);
  });

  it("with focus nowhere, is theirs if it opened after Psi's, and Psi's if before", () => {
    answerModal();
    const under = dialog("theirs");
    const psi = dialog("psi");
    expect(topmostModal()).toBe(psi);
    under.remove();
    expect(topmostModal()).toBe(psi);
    const over = dialog("theirs");
    expect(topmostModal()).toBe(over);
  });

  it("is told to subscribers after a nested dialog has really closed", () => {
    answerModal();
    const outer = dialog("psi");
    const inner = dialog("psi");
    let last = topmostModal();
    const stop = subscribeModals(() => void (last = topmostModal()));
    expect(last).toBe(inner);
    closeTracked(inner);
    expect(last).toBe(outer);
    stop();
  });

  it("is Psi's dialog where the selector is not known", () => {
    vi.spyOn(Document.prototype, "querySelectorAll").mockImplementation(() => {
      throw new SyntaxError("unknown pseudo-class");
    });
    expect(dialog("psi")).toBe(topmostModal());
  });
});
