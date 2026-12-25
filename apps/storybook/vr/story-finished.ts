import type { Page } from "@playwright/test";

type Channel = { last(event: string): unknown[] | undefined };
type Threw = { message?: string; stack?: string };

/** Waits until Storybook has rendered the story and run its play function, and
 * fails if either threw (D208). Storybook ends a story whose play function threw
 * as it ends any other, so its picture was taken half way through and the reason
 * was nowhere. The channel keeps the last arguments of every event. */
export async function storyFinished(page: Page): Promise<void> {
  const seen = await page.waitForFunction(() => {
    const channel = (window as unknown as { __STORYBOOK_ADDONS_CHANNEL__?: Channel }).__STORYBOOK_ADDONS_CHANNEL__;
    const finished = channel?.last("storyFinished")?.[0] as { storyId: string; status: string } | undefined;
    if (!channel || !finished) return null;
    const errors = [
      channel.last("playFunctionThrewException")?.[0],
      channel.last("storyThrewException")?.[0],
      ...((channel.last("unhandledErrorsWhilePlaying")?.[0] as unknown[]) ?? []),
    ].filter(Boolean) as Threw[];
    return { ...finished, errors: errors.map((e) => e.stack || e.message || String(e)) };
  });
  const { storyId, status, errors } = (await seen.jsonValue())!;
  if (errors.length > 0 || status === "error") {
    throw new Error(`The story ${storyId} threw, in its render or its play function:\n${errors.join("\n\n") || "no error was reported"}`);
  }
}
