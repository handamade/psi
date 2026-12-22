import { describe, expect, it } from "vitest";
import { hasLongWord } from "./longWord.js";

const id = "8".repeat(30);

describe("hasLongWord", () => {
  it.each<[string, React.ReactNode]>([
    ["a string", `Number ${id} is refused`],
    ["a number after text", ["Row ", id]],
    ["an element's text", <>Number <code>{id}</code></>],
    ["a run split between nodes", <>{"8".repeat(20)}<b>{"8".repeat(10)}</b></>],
  ])("finds it in %s", (_, node) => expect(hasLongWord(node)).toBe(true));

  it.each<[string, React.ReactNode]>([
    ["ordinary text", "Authentication is required internationally"],
    ["one character less", "8".repeat(29)],
    ["nothing", null],
    ["false", false],
  ])("does not in %s", (_, node) => expect(hasLongWord(node)).toBe(false));
});
