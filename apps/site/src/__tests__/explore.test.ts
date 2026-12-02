import { beforeEach, describe, expect, it } from "vitest";

import { applyState } from "../explore/apply";
import { DEFAULTS, parseState, stateToSearch, type ExploreState } from "../explore/state";

const options = { variants: ["accent", "danger"], sizes: ["24", "32"] };

describe("the URL", () => {
  it("round-trips every parameter", () => {
    const state: ExploreState = { q: "but ton", variant: "danger", size: "24", state: "pressed", theme: "ember" };
    expect(parseState(stateToSearch(state), options)).toEqual(state);
  });

  it("leaves defaults out and drops values that do not exist", () => {
    expect(stateToSearch(DEFAULTS)).toBe("");
    expect(parseState("?variant=primary&size=99&state=on&theme=blue&x=1", options)).toEqual(DEFAULTS);
  });
});

describe("applyState", () => {
  let wall: HTMLElement;
  const cell = (id: string, variant: string, size: string) =>
    `<div data-cell="${id}" data-variant="${variant}" data-size="${size}" data-column="${size}"></div>`;
  const hidden = (selector: string) => wall.querySelector<HTMLElement>(selector)!.hidden;

  beforeEach(() => {
    wall = document.createElement("div");
    wall.innerHTML = `
      <section data-section="Button"><div data-explore-scope data-psi-theme="light">
        <span data-head="24"></span><span data-head="32"></span>
        <div data-row="accent">${cell("a24", "accent", "24")}${cell("a32", "accent", "32")}</div>
        <div data-row="danger">${cell("d24", "danger", "24")}${cell("d32", "danger", "32")}</div>
      </div></section>
      <section data-section="AppShell"><div data-explore-scope>
        <div data-row=""><div data-cell="s"><iframe data-frame="/f/"></iframe></div></div>
      </div></section>`;
  });

  it("shows everything by default", () => {
    expect(applyState(wall, DEFAULTS)).toBe(5);
  });

  it("hides cells, and the rows, heads and sections they leave empty", () => {
    expect(applyState(wall, { ...DEFAULTS, variant: "danger", size: "32" })).toBe(1);
    expect(hidden('[data-cell="d32"]')).toBe(false);
    expect(hidden('[data-row="accent"]')).toBe(true);
    expect(hidden('[data-head="24"]')).toBe(true);
    expect(hidden('[data-head="32"]')).toBe(false);
    expect(hidden('[data-section="AppShell"]')).toBe(true);
    expect(applyState(wall, DEFAULTS)).toBe(5);
    expect(hidden('[data-row="accent"]')).toBe(false);
  });

  it("matches the text against the section's names, in any case", () => {
    expect(applyState(wall, { ...DEFAULTS, q: " APPsh " })).toBe(1);
  });

  it("sets the theme and the forced state on scopes and frames", () => {
    applyState(wall, { ...DEFAULTS, theme: "ember", state: "pressed" });
    const scope = wall.querySelector<HTMLElement>("[data-explore-scope]")!;
    expect(scope.dataset.psiTheme).toBe("ember");
    expect(scope.dataset.psiForce).toBe("hover active");
    expect(wall.querySelector("iframe")!.getAttribute("src")).toBe("/f/?theme=ember&force=hover+active");
  });

  describe("a frame", () => {
    const frameOf = () => wall.querySelector<HTMLIFrameElement>("iframe")!;
    const loaded = () => {
      document.body.append(wall);
      const doc = frameOf().contentDocument!;
      doc.body.innerHTML = '<div id="scope" data-psi-theme="light" data-psi-force=""></div>';
      return doc.getElementById("scope")!;
    };

    it("that has loaded gets the state in its scope, and its src is left alone", () => {
      const scope = loaded();
      applyState(wall, { ...DEFAULTS, theme: "ember", state: "pressed" });
      expect(scope.dataset.psiTheme).toBe("ember");
      expect(scope.dataset.psiForce).toBe("hover active");
      expect(frameOf().hasAttribute("src")).toBe(false);
      wall.remove();
    });

    it("that is still loading, or has not started, gets the state in its src", () => {
      document.body.append(wall);
      applyState(wall, { ...DEFAULTS, theme: "dark" });
      expect(frameOf().getAttribute("src")).toBe("/f/?theme=dark&force=");
      applyState(wall, { ...DEFAULTS, theme: "acme", state: "focus" });
      expect(frameOf().getAttribute("src")).toBe("/f/?theme=acme&force=focus-visible");
      wall.remove();
    });

    it("whose scope exists but whose document has not finished loading still gets it through the src", () => {
      const scope = loaded();
      Object.defineProperty(frameOf().contentDocument!, "readyState", { value: "loading", configurable: true });
      applyState(wall, { ...DEFAULTS, theme: "dark" });
      expect(frameOf().getAttribute("src")).toBe("/f/?theme=dark&force=");
      expect(scope.dataset.psiTheme).toBe("light");
      wall.remove();
    });
  });
});
