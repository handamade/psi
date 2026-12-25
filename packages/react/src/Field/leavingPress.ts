/** The press that is down, from `mousedown` to its end, as the control in a
 * Field that had the focus when it began.
 *
 * `mousedown` blurs the control, so an error set on leaving renders while the
 * button is still down. What it moves is then no longer under the pointer at
 * `mouseup`, and the browser sends its `click` to the parent instead. A Field
 * reads this to wait with its message line. */
let press: Element | null = null;
const waiting = new Set<() => void>();
let watchers = 0;
let afterClick: ReturnType<typeof setTimeout> | undefined;

/** Whether a press is down that has taken the focus from a control in a Field.
 * One that leaves the focus where it is, such as a drag on a slider, is not. */
export const isLeaving = (): boolean => press !== null && document.activeElement !== press;

/** Calls back once, when the press ends: now, if it has. Returns the way out. */
export function onPressEnd(callback: () => void): () => void {
  if (!press) callback();
  else waiting.add(callback);
  return () => void waiting.delete(callback);
}

function end() {
  clearTimeout(afterClick);
  afterClick = undefined;
  press = null;
  const callbacks = [...waiting];
  waiting.clear();
  callbacks.forEach((callback) => callback());
}

function start(event: MouseEvent) {
  // Only a real press has a place on the screen. One that a test makes up may never end.
  if (!event.isTrusted || event.button !== 0) return;
  end();
  // These act as the button goes down and need no click. A select's list can keep
  // the `mouseup` until it closes, and a slider's drag can change an error.
  if ((event.target as Element).closest?.("select, input[type=range]")) return;
  const focused = document.activeElement;
  if (focused?.closest("[data-psi-field]")) press = focused;
}

const MODIFIERS = ["Shift", "Control", "Alt", "Meta"];

/** `click`, which follows `mouseup`, ends a press once the page has handled it: a
 * link in the description must still be there for it, and the error must be
 * there for the `submit` it causes. A press that gives no click, such as one
 * released outside the window, ends just after its `mouseup`. The rest are for
 * one that gets no `mouseup`: a drag, a menu, another window, an alert. */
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

function clicked() {
  if (afterClick !== undefined) end();
}

const ENDS = ["mouseup", "mousemove", "dragstart", "contextmenu", "pointercancel", "keydown", "blur"];

/** Listens while a Field is mounted, once for all of them. */
export function watchPresses(): () => void {
  if (watchers++ === 0) {
    window.addEventListener("mousedown", start, true);
    window.addEventListener("click", clicked);
    ENDS.forEach((type) => window.addEventListener(type, maybeEnd, true));
  }
  return () => {
    if (--watchers > 0) return;
    window.removeEventListener("mousedown", start, true);
    window.removeEventListener("click", clicked);
    ENDS.forEach((type) => window.removeEventListener(type, maybeEnd, true));
    end();
  };
}
