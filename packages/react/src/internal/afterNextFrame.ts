// packages/react/src/internal/afterNextFrame.ts

/** D177: run `callback` one animation frame and one task from now; returns the
 * cancel. Both halves matter. Chromium delivers a dialog's `close` event with
 * the next animation frame, before its callbacks, and a plain setTimeout(0) can
 * run ahead of it. The task after the frame lets effects that React scheduled
 * run first. A hidden page has no frames, so there it waits until shown. */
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
