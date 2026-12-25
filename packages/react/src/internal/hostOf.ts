/** The element a shadow tree hangs on, from anything inside it; null in the
 * document's own tree. */
export const hostOf = (el: Element): Element | null => {
  const root = el.getRootNode();
  return "host" in root ? (root as ShadowRoot).host : null;
};
