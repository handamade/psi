const BLOCK = /^(P|DIV|LI|UL|OL|DL|DT|DD|H[1-6]|BR|TR|TD|TH|SECTION|PRE|BLOCKQUOTE|BUTTON)$/;

/** The text a screen reader reads for an element (D180), as one string: hidden
 * parts left out, an `aria-label` in place of what it names, and a space where
 * the page shows a new line or box. `skip` leaves out one more part. */
export function spokenText(root: Element, skip?: string): string {
  const read = (node: Node): string => {
    if (node.nodeType === Node.TEXT_NODE) return node.textContent ?? "";
    if (!(node instanceof Element)) return "";
    if (node.getAttribute("aria-hidden") === "true" || (skip && node.matches(skip))) return "";
    const text = node.getAttribute("aria-label") ?? Array.from(node.childNodes, read).join("");
    return BLOCK.test(node.tagName) || node.classList.contains("psi-sr-only") ? ` ${text} ` : text;
  };
  return read(root).replace(/\s+/g, " ").trim();
}
