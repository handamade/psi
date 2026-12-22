// packages/react/src/internal/afterNextFrame.ts

/** D177: run `callback` after the next animation-frame callbacks and one task
 * more; returns the cancel. The task lets effects that React scheduled run
 * first. Called from an event that Chromium delivers in the frame itself (a
 * dialog's `close`, `resize`), that is still the current frame. A hidden page
 * has no frames, so there it waits until shown. */
export function afterNextFrame(doc: Document, callback: () => void): () => void {
  const win = doc.defaultView;
  if (!win) return () => {};
  let timer: number | undefined;
  const later = () => {
    timer = win.setTimeout(callback, 0);
  };
  if (typeof win.requestAnimationFrame !== "function") {
    later();
    return () => win.clearTimeout(timer);
  }
  const frame = win.requestAnimationFrame(later);
  return () => {
    win.cancelAnimationFrame(frame);
    win.clearTimeout(timer);
  };
}
