import { deriveTheme, parsePrompt } from "@handamade/psi-tokens/generate";
import { beforeEach, describe, expect, it } from "vitest";

import { addressOf, SITES } from "../chrome/sites";
import { BRAND_KEY, MODE_KEY } from "../theme";

const site = (id: string) => SITES.find((s) => s.id === id)!;
const after = (url: string) => Object.fromEntries(new URLSearchParams(new URL(url, "https://psi.kurkin.de").hash.slice(1)));
const store = (over: object = {}) => {
  const pair = deriveTheme(parsePrompt("midnight fintech, confident and calm"));
  const caches = { light: pair.light.customProperties, dark: pair.dark.customProperties };
  localStorage.setItem(BRAND_KEY, JSON.stringify({ vector: { ...pair.vector, ...over }, caches }));
};

beforeEach(() => localStorage.clear());

describe("the address of another site (D235)", () => {
  it("is plain while the visitor has chosen nothing", () => {
    expect(SITES.map((s) => addressOf(s))).toEqual(["https://kurkin.de/", "/", "https://lab.kurkin.de/"]);
  });

  it("takes a chosen mode and a brand to the lab, after the #", () => {
    localStorage.setItem(MODE_KEY, "dark");
    store();
    const url = addressOf(site("lab"));
    expect(url.split("#")[0]).toBe("https://lab.kurkin.de/");
    expect(after(url)).toEqual({ theme: "dark", hue: "260", chroma: "calm", radius: "4", accent: "698eca" });
  });

  it("takes neither to the portfolio, which keeps its own colour, nor to this site", () => {
    localStorage.setItem(MODE_KEY, "dark");
    store();
    expect(addressOf(site("portfolio"))).toBe("https://kurkin.de/");
    expect(addressOf(site("psi"))).toBe("/");
  });

  it("names the crossing and its colour only to a site that knows its half", () => {
    expect(after(addressOf(site("lab"), "#1368e9"))).toEqual({ from: "psi", cover: "1368e9" });
    expect(addressOf(site("portfolio"), "#1368e9")).toBe("https://kurkin.de/");
  });

  it("leaves out a cover that is not a colour", () => {
    expect(addressOf(site("lab"), "red")).toBe("https://lab.kurkin.de/");
  });

  it.each([[359.999, "0"], [12.3456, "12.35"], [0, "0"]])("writes a hue of %s as %s", (hue, text) => {
    store({ hue });
    expect(after(addressOf(site("lab"))).hue).toBe(text);
  });

  it("sends no free text: neither a brand's name nor its fonts", () => {
    store({ name: "my-secret-client", fonts: { sans: "Evil" } });
    expect(addressOf(site("lab"))).not.toMatch(/secret|Evil/);
  });

  it("ignores a stored brand that is broken", () => {
    localStorage.setItem(BRAND_KEY, JSON.stringify({ vector: { hue: 999 }, caches: {} }));
    expect(addressOf(site("lab"))).toBe("https://lab.kurkin.de/");
  });
});
