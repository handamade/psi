import { afterEach, describe, expect, it } from "vitest";
import { firstTabStop, hasTabStop } from "./tabStop.js";

const root = (html: string) => {
  document.body.innerHTML = `<div id="root">${html}</div>`;
  return document.getElementById("root")!;
};
afterEach(() => {
  document.body.innerHTML = "";
});

describe("firstTabStop (D213)", () => {
  it("is the first control that Tab stops at, in the order of the page", () => {
    const el = root(
      '<button disabled>a</button><a href="#x" tabindex="-1">b</a><div hidden><button>c</button></div><div inert><input /></div><input type="hidden" /><div contenteditable="true" tabindex="0" id="yes">d</div><button>e</button>',
    );
    expect(firstTabStop(el)?.id).toBe("yes");
    expect(hasTabStop(el)).toBe(true);
  });

  it("is null where there is none", () => {
    const el = root("<p>Text</p><button disabled>a</button>");
    expect(firstTabStop(el)).toBeNull();
    expect(hasTabStop(el)).toBe(false);
  });
});
