import { afterEach, describe, expect, it } from "vitest";
import { activeIn, f6Stops, nextStop } from "./paneCycle.js";

afterEach(() => document.body.replaceChildren());

const el = (id: string) => document.getElementById(id)!;
const ids = (stops: (HTMLElement | undefined)[]) => stops.map((stop) => stop?.id);

/** A page as an app has one: something before the shell, in it, and after it. */
function page() {
  document.body.innerHTML = `
    <button id="before"></button>
    <div id="shell">
      <a id="skip" href="#main"></a>
      <div id="header"><button id="in-header"></button></div>
      <button id="between"></button>
      <div id="sidebar"></div>
      <main id="main" tabindex="-1">
        <button id="toolbar"></button>
        <section id="one" data-psi-split-pane><button id="in-one"></button></section>
        <div id="handle" tabindex="0"></div>
        <section id="two" data-psi-split-pane></section>
      </main>
    </div>
    <button id="after"></button>`;
}
const stops = () => f6Stops(el("header"), el("sidebar"), el("main"));

describe("F6: the next stop (D192)", () => {
  it.each([
    ["before", "header", "two"],
    ["skip", "header", "two"],
    ["in-header", "sidebar", "two"],
    ["between", "sidebar", "header"],
    ["main", "one", "sidebar"],
    ["toolbar", "one", "sidebar"],
    ["in-one", "two", "sidebar"],
    ["handle", "two", "one"],
    ["after", "header", "two"],
  ])("from %s: %s, and back %s", (from, next, back) => {
    page();
    expect(ids(stops())).toEqual(["header", "sidebar", "one", "two"]);
    expect(nextStop(stops(), el(from), false)?.id).toBe(next);
    expect(nextStop(stops(), el(from), true)?.id).toBe(back);
  });

  it("from nowhere: the first, and back the last", () => {
    page();
    expect(activeIn(document)).toBeNull();
    expect(nextStop(stops(), null, false)?.id).toBe("header");
    expect(nextStop(stops(), null, true)?.id).toBe("two");
    expect(nextStop([], null, false)).toBeUndefined();
  });

  it("skips a stop that is inert or hidden, itself or by what it is in", () => {
    page();
    el("header").setAttribute("inert", "");
    el("two").hidden = true;
    expect(ids(stops())).toEqual(["sidebar", "one"]);
    el("two").hidden = false;
    el("shell").setAttribute("inert", "");
    expect(stops()).toEqual([]);
  });

  it("asks the browser what is visible, where it can say", () => {
    page();
    el("sidebar").checkVisibility = () => false;
    el("two").checkVisibility = () => true;
    el("two").hidden = true; // shown all the same by the app's CSS
    expect(ids(stops())).toEqual(["header", "one", "two"]);
  });

  it("stops at main when none of its panes can be reached", () => {
    page();
    el("one").hidden = true;
    el("two").setAttribute("inert", "");
    expect(ids(stops())).toEqual(["header", "sidebar", "main"]);
  });
});

describe("F6: focus in a shadow root (D192)", () => {
  const attach = (id: string) => {
    const shadow = el(id).attachShadow({ mode: "open" });
    shadow.innerHTML = '<button id="deep"></button>';
    return shadow.getElementById("deep")!;
  };

  it("counts as focus in the pane that holds the host, and as its place outside the panes", () => {
    page();
    const pane = document.createElement("div");
    pane.id = "widget";
    el("one").append(pane);
    attach("widget").focus();
    expect(activeIn(document)?.id).toBe("deep");
    expect(nextStop(stops(), activeIn(document), false)?.id).toBe("two");
    el("main").insertBefore(document.createElement("div"), el("handle")).id = "loose";
    attach("loose").focus();
    expect(nextStop(stops(), activeIn(document), false)?.id).toBe("two");
    expect(nextStop(stops(), activeIn(document), true)?.id).toBe("one");
  });

  it("is seen when the whole shell is in one", () => {
    document.body.innerHTML = '<button id="before"></button><div id="app"></div>';
    const shadow = el("app").attachShadow({ mode: "open" });
    shadow.innerHTML = '<div id="header"><button id="in-header"></button></div><main id="main"></main>';
    const inside = (id: string) => shadow.getElementById(id)!;
    const all = () => f6Stops(inside("header"), null, inside("main"));
    inside("in-header").focus();
    expect(nextStop(all(), activeIn(document), false)?.id).toBe("main");
    el("before").focus();
    expect(nextStop(all(), activeIn(document), false)?.id).toBe("header");
    el("app").setAttribute("inert", "");
    expect(all()).toEqual([]);
  });
});
