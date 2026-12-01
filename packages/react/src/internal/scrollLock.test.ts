import { afterEach, describe, it, expect } from "vitest";
import { lockScroll } from "./scrollLock.js";

afterEach(() => {
  document.body.style.overflow = "";
});

describe("lockScroll (D152)", () => {
  it("locks, and the release restores what was there", () => {
    document.body.style.overflow = "auto";
    const release = lockScroll(document);
    expect(document.body.style.overflow).toBe("hidden");
    release();
    expect(document.body.style.overflow).toBe("auto");
  });

  it("restores only when the last lock is released, in any order", () => {
    const outer = lockScroll(document);
    const inner = lockScroll(document);
    outer();
    expect(document.body.style.overflow).toBe("hidden");
    inner();
    expect(document.body.style.overflow).toBe("");
  });

  it("a release called twice counts once", () => {
    const a = lockScroll(document);
    const b = lockScroll(document);
    a();
    a();
    expect(document.body.style.overflow).toBe("hidden");
    b();
    expect(document.body.style.overflow).toBe("");
  });
});
