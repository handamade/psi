// packages/react/src/internal/scrollLock.ts
interface LockState {
  count: number;
  saved: string;
}

const locks = new WeakMap<Document, LockState>();

/** D152: lock the page's scroll; returns the release. Counted per document:
 * the first lock saves body.style.overflow, the last release restores it,
 * in whatever order the releases come. A release called twice counts once. */
export function lockScroll(doc: Document): () => void {
  let state = locks.get(doc);
  if (!state) {
    state = { count: 0, saved: "" };
    locks.set(doc, state);
  }
  if (state.count === 0) {
    state.saved = doc.body.style.overflow;
    doc.body.style.overflow = "hidden";
  }
  state.count += 1;
  const held = state;
  let released = false;
  return () => {
    if (released) return;
    released = true;
    held.count -= 1;
    if (held.count === 0) doc.body.style.overflow = held.saved;
  };
}
