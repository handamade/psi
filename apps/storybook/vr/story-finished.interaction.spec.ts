import { expect, test } from "@playwright/test";
import { storyFinished } from "./story-finished";

const STORY = "/iframe.html?id=components-tooltip--top&globals=theme:light;vr:true";

test("a story whose play function throws fails, with the error @interaction", async ({ page }) => {
  // The play function hovers; the hover is what breaks.
  await page.addInitScript(() => {
    const send = EventTarget.prototype.dispatchEvent;
    EventTarget.prototype.dispatchEvent = function (event) {
      if (event.type === "pointerover" || event.type === "mouseover") throw new Error("broken on purpose");
      return send.call(this, event);
    };
  });
  await page.goto(STORY);
  await expect(storyFinished(page)).rejects.toThrow(/components-tooltip--top threw[\s\S]*broken on purpose/);
});

test("a story whose play function works passes @interaction", async ({ page }) => {
  await page.goto(STORY);
  await storyFinished(page);
});
