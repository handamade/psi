/** The press that is taking the focus out of a Field, from `mousedown` to its
 * end, as the node it began on.
 *
 * `mousedown` blurs the control, so an error set on leaving renders while the
 * button is still down. What it moves is then no longer under the pointer at
 * `mouseup`, and the browser sends its `click` to the parent instead. A Field
 * reads this to wait with its message line. */
let press: Node | null = null;
const waiting = new Set<() => void>();
let watchers = 0;
let afterClick: ReturnType<typeof setTimeout> | undefined;

/** Where the press began, or null when there is none. */
export const leavingPress = (): Node | null => press;

/** Calls back once, when the press ends: now, if it has. Returns the way out. */
export function onPressEnd(callback: () => void): () => void {
  if (!press) callback();
  else waiting.add(callback);
  return () => void waiting.delete(callback);
}

function end() {
  clearTimeout(afterClick);
  press = null;
  const callbacks = [...waiting];
  waiting.clear();
  callbacks.forEach((callback) => callback());
}

function start(event: MouseEvent) {
  // Only a real press has a place on the screen. One that a test makes up may never end.
  if (!event.isTrusted || event.button !== 0) return;
  end();
  if (document.activeElement?.closest("[data-psi-field]")) press = event.target as Node;
}

const MODIFIERS = ["Shift", "Control", "Alt", "Meta"];

/** `mouseup` ends a press, outside the window too, once its `click` is done: a
 * link in the description must still be there for it. The rest are for a press
 * that gets no `mouseup`: a drag, a menu, another window, an alert. */
function maybeEnd(event: Event) {
  if (!press) return;
  if (event.type === "mouseup") {
    if ((event as MouseEvent).button !== 0) return;
    clearTimeout(afterClick);
    afterClick = setTimeout(end);
    return;
  }
  if (event.type === "mousemove" && (event as MouseEvent).buttons & 1) return;
  if (event.type === "keydown" && MODIFIERS.includes((event as KeyboardEvent).key)) return;
  // A control's own blur passes the window on its way down.
  if (event.type === "blur" && event.target !== window) return;
  end();
}

const ENDS = ["mouseup", "mousemove", "dragstart", "contextmenu", "pointercancel", "keydown", "blur"];

/** Listens while a Field is mounted, once for all of them. */
export function watchPresses(): () => void {
  if (watchers++ === 0) {
    window.addEventListener("mousedown", start, true);
    ENDS.forEach((type) => window.addEventListener(type, maybeEnd, true));
  }
  return () => {
    if (--watchers > 0) return;
    window.removeEventListener("mousedown", start, true);
    ENDS.forEach((type) => window.removeEventListener(type, maybeEnd, true));
    end();
  };
}
