import type { Page } from "@playwright/test";

/** Waits until nothing on the page moves any more. A popup is drawn smaller than it
 * is while it opens (D231), so a spec that measures one, or what is in it, waits for
 * this first. What never ends, such as a loader, is not waited for. */
export const settled = (page: Page) =>
  page.evaluate(() =>
    Promise.allSettled(
      document
        .getAnimations()
        .filter((one) => one.effect?.getComputedTiming().endTime !== Infinity)
        .map((one) => one.finished),
    ).then(() => undefined),
  );
