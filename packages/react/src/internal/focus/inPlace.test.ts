// D136/D153: the control in the item now at the lost item's position.
import { describe, it, expect } from "vitest";
import { controlInPlace } from "./inPlace.js";

function items(spec: string) {
  // "a b - c": each letter an item with a button; "-" an item with none.
  document.body.innerHTML = "";
  return spec.split(" ").map((s, i) => {
    const el = document.createElement("div");
    el.id = `item${i}`;
    if (s !== "-") {
      const b = document.createElement("button");
      b.textContent = s;
      el.append(b);
    }
    document.body.append(el);
    return el;
  });
}
const controlIn = (item: HTMLElement) => item.querySelector("button");

describe("controlInPlace", () => {
  it("returns the control of the item that took the lost one's position", () => {
    const before = items("a b c");
    const lost = before[1]!;
    lost.remove();
    const now = before.filter((e) => e.isConnected);
    expect(controlInPlace(before, now, lost, controlIn)?.textContent).toBe("c");
  });

  it("returns the new last when the lost item was last", () => {
    const before = items("a b c");
    const lost = before[2]!;
    lost.remove();
    expect(controlInPlace(before, before.filter((e) => e.isConnected), lost, controlIn)?.textContent).toBe("b");
  });

  it("passes over items with nothing to focus, forward first, then back", () => {
    const before = items("a b - -");
    const lost = before[1]!;
    lost.remove();
    expect(controlInPlace(before, before.filter((e) => e.isConnected), lost, controlIn)?.textContent).toBe("a");
  });

  it("goes on past an item with nothing to focus before it turns back (D208)", () => {
    const before = items("a b - c");
    const lost = before[1]!;
    lost.remove();
    expect(controlInPlace(before, before.filter((e) => e.isConnected), lost, controlIn)?.textContent).toBe("c");
  });

  it("accepts an element inside the lost item", () => {
    const before = items("a b c");
    const lost = before[0]!;
    const button = lost.querySelector("button")!;
    lost.remove();
    expect(controlInPlace(before, before.filter((e) => e.isConnected), button, controlIn)?.textContent).toBe("b");
  });

  it("returns null when nothing is left", () => {
    const before = items("a");
    before[0]!.remove();
    expect(controlInPlace(before, [], before[0]!, controlIn)).toBeNull();
  });
});
