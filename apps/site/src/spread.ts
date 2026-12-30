import { flushSync } from "react-dom";

/**
 * A theme arrives like light (D235): what `paint` changes is shown in a circle that grows from the
 * control that was pressed. A same-document view transition, drawn by crossing.css. Where the
 * browser has none, under less motion, and with no control to start from, the page changes at once.
 */

/** What a change goes from and to, when the way back is known: a colour mode's name. */
export interface Turn {
  from: string;
  to: string;
}

interface Running {
  transition: ViewTransition;
  /** The control it came from, or the row of them that control is in. */
  source: Element;
  turn?: Turn;
  /** Paints what the circle brings, once. The browser runs it when it has its picture of the old page. */
  arrive: () => void;
  /** Set while the circle goes back: paints what the page then shows. */
  back?: () => void;
  circle?: Animation;
}

let running: Running | null = null;

const holds = (el: Element, x: number, y: number) => {
  const box = el.getBoundingClientRect();
  return x >= box.left && x <= box.right && y >= box.top && y <= box.bottom;
};

/**
 * While the browser shows a picture of the page, every press lands on <html> (measured in Chromium and
 * WebKit; `pointer-events: none` on the picture does not change it). So a plain click on the control the spread
 * came from, or in its open menu, is passed to it, and can turn the circle back; any other press ends the spread at
 * once, and a click goes to what is under it. What cannot be passed on, a drag, a middle click or a press inside a
 * framed example, works from the next press. Keys need none of this.
 */
function onPress(event: PointerEvent): void {
  if (!running) return;
  const { source } = running;
  const menu = document.getElementById(source.getAttribute("aria-controls") ?? "");
  const own = [source, ...source.querySelectorAll("button, [role=radio]"), ...(menu?.querySelectorAll("[role=menuitemradio]") ?? [])]
    .filter((el) => holds(el, event.clientX, event.clientY))
    .at(-1);
  if (!own) settleSpread();
  const pass = (click: MouseEvent) => {
    // A finger's tap finds its own target, now that the page is back.
    if (click.target !== document.documentElement) return;
    const target = own ?? document.elementFromPoint(click.clientX, click.clientY);
    if (!target || target === document.documentElement) return;
    click.stopImmediatePropagation();
    target.closest<HTMLElement>("a[href], button, input, select, textarea, summary, [tabindex]")?.focus({ preventScroll: true });
    target.dispatchEvent(new MouseEvent("click", click));
  };
  const over = new AbortController();
  addEventListener("click", pass, { capture: true, once: true, signal: over.signal });
  // The click follows in the same turn as the release. A drag has none.
  const done = () => setTimeout(() => over.abort());
  for (const end of ["pointerup", "pointercancel"]) addEventListener(end, done, { signal: over.signal });
}

/** Paints, with the new colours whole: the page and its controls fade a change of colour, and in the circle
 * that fade would be seen as a grey page. */
function paintWhole(paint: () => void): void {
  flushSync(paint);
  const frames = [...document.querySelectorAll<HTMLIFrameElement>("iframe[data-follows-page]")];
  for (const page of [document, ...frames.map((f) => f.contentDocument)]) {
    for (const a of page?.getAnimations() ?? []) if ("transitionProperty" in a) a.finish();
  }
}

const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Where the running spread is going, when its way back is known. */
export const heading = (): string | undefined => running?.turn && (running.back ? running.turn.from : running.turn.to);

/** Ends what is running, at once, on the page the visitor chose last. */
export function settleSpread(): void {
  const was = running;
  running = null;
  if (!was) return;
  removeEventListener("pointerdown", onPress, true);
  removeEventListener("wheel", settleSpread);
  for (const end of ["x", "y", "reach"]) document.documentElement.style.removeProperty(`--site-spread-${end}`);
  // Skipping does not stop the browser from painting later, over what comes next.
  was.arrive();
  if (was.back) paintWhole(was.back);
  was.transition.skipTransition();
}

/** A second press halfway: turns the circle round, and says whether that was all there was to do. */
function turnBack(turn: Turn | undefined, paint: () => void): boolean {
  if (!running?.turn || !turn) return false;
  if (turn.to === heading()) return true;
  if (turn.to !== (running.back ? running.turn.to : running.turn.from)) return false;
  running.back = running.back ? undefined : paint;
  // Not drawn yet: `ready` below looks at `back`.
  running.circle?.reverse();
  return true;
}

function aim(from: Element): void {
  const box = from.getBoundingClientRect();
  const x = box.left + box.width / 2;
  const y = box.top + box.height / 2;
  // A tenth more than the farthest corner: on a phone the picture is taller than the page, by the browser's own bars.
  const reach = 1.1 * Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  const { style } = document.documentElement;
  style.setProperty("--site-spread-x", `${x}px`);
  style.setProperty("--site-spread-y", `${y}px`);
  style.setProperty("--site-spread-reach", `${Math.ceil(reach)}px`);
}

export function spread(from: Element | null | undefined, paint: () => void, turn?: Turn): void {
  if (turnBack(turn, paint)) return;
  settleSpread();
  if (!from || !document.startViewTransition || document.hidden || still()) {
    paint();
    return;
  }
  aim(from);
  let painted = false;
  const arrive = () => {
    if (painted) return;
    painted = true;
    paintWhole(paint);
  };
  const transition = document.startViewTransition(arrive);
  const own: Running = { transition, arrive, turn, source: from.closest("[role=radiogroup]") ?? from };
  running = own;
  addEventListener("pointerdown", onPress, true);
  // A docs page scrolls inside <main>, which the wheel cannot reach either.
  addEventListener("wheel", settleSpread, { passive: true });
  const end = () => {
    if (running === own) settleSpread();
  };
  transition.ready.then(() => {
    if (running !== own) return;
    // Pressed again before the first picture was there.
    if (own.back) return end();
    own.circle = document.getAnimations().find((a) => (a.effect as KeyframeEffect | null)?.pseudoElement === "::view-transition-new(root)");
    // Before the browser puts the live page back, so a circle that went back never shows what it left.
    own.circle?.finished.then(end, () => {});
  }, () => {});
  transition.finished.then(end, end);
}
