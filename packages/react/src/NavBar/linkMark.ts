import type { MarkKind, Stand } from "../internal/mark/useTravellingMark.js";
import styles from "./navbar.module.css";

/** The text of a link that a line under the link is drawn under: not what is in a box
 * of its own, such as a count. */
function textBoxes(link: HTMLElement): DOMRect[] {
  const boxes: DOMRect[] = [];
  const range = document.createRange();
  const texts = document.createTreeWalker(link, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, (node) => {
    if (!(node instanceof HTMLElement)) return node instanceof Text ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
    const { display, position, float } = getComputedStyle(node);
    const apart = /^inline-|^none$/.test(display) || /absolute|fixed/.test(position) || float !== "none";
    return apart ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_SKIP;
  });
  while (texts.nextNode()) {
    range.selectNodeContents(texts.currentNode);
    boxes.push(...Array.from(range.getClientRects()).filter(({ width }) => width > 0));
  }
  return boxes;
}

function stand(link: HTMLElement): Stand | null {
  const boxes = textBoxes(link);
  const top = Math.min(...boxes.map((box) => box.top));
  // On two lines there are two marks.
  if (boxes.length === 0 || boxes.some((box) => box.top >= top + box.height / 2)) return null;
  return { start: Math.min(...boxes.map(({ left }) => left)), end: Math.max(...boxes.map(({ right }) => right)), across: top };
}

/** The colour a link is fading to, or has. */
function colorOf(link: HTMLElement): string {
  const fade = link
    .getAnimations()
    .find((one) => (one as Partial<CSSTransition>).transitionProperty === "color") as CSSTransition | undefined;
  const last = (fade?.effect as KeyframeEffect | undefined)?.getKeyframes().at(-1)?.color;
  return typeof last === "string" ? last : getComputedStyle(link).color;
}

const COPIED = ["fontFamily", "fontSize", "fontWeight", "fontStyle", "fontStretch", "lineHeight", "textDecorationThickness", "textUnderlineOffset"] as const;

/** The line under the current link on its way to another (D230). It is a line under
 * text as well, in the link's font, so each browser puts it at the height and in the
 * thickness it gives the link's own. The text is one full stop in no colour: Chromium
 * paints nothing for a moving element that holds only a blank, not even its line. */
export const linkMark: MarkKind = {
  items: `.${styles.links} a:not(:where(.${styles.links} [popover] *))`,
  chosen: `.${styles.links} a[aria-current]:not([aria-current="false"], :where(.${styles.links} [popover] *))`,
  attributes: ["aria-current"],
  stand,
  withText: true,
  element: () => {
    const line = document.createElement("span");
    line.className = styles.mark;
    line.textContent = ".";
    line.style.letterSpacing = "0px";
    return line;
  },
  draw: ({ element, item, to, scale }) => {
    const link = getComputedStyle(item);
    // An app can take the line off, or draw one that cannot be stretched.
    if (!link.textDecorationLine.includes("underline") || link.textDecorationStyle !== "solid") return null;
    for (const property of COPIED) element.style[property] = link[property];
    element.style.textDecorationColor = link.textDecorationColor === link.color ? colorOf(item) : link.textDecorationColor;

    const text = stand(item);
    const own = stand(element);
    const length = to.end - to.start;
    if (!text || !own || length <= 0) return null;
    element.style.letterSpacing = `${length - (own.end - own.start) / scale}px`;
    element.style.top = `${(text.across - own.across) / scale}px`;
    return [
      {
        element,
        look: ({ start, end }) => ({ translate: `${start}px 0px`, scale: `${Math.max(0, end - start) / length} 1` }),
      },
    ];
  },
};
