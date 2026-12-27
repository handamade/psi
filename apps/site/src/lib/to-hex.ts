/** A colour as a hex string, alpha included. A shader and a link both take sRGB strings and Psi's
 *  tokens are OKLCH formulas, so the browser resolves the colour on a probe and one
 *  pixel converts it. The probe must have no transition on its colour. */
export function toHex(color: string, probe: HTMLElement): string | null {
  probe.style.color = color;
  const resolved = getComputedStyle(probe).color;
  probe.style.color = "";
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx || !resolved) return null;
  ctx.fillStyle = resolved;
  ctx.fillRect(0, 0, 1, 1);
  const rgba = ctx.getImageData(0, 0, 1, 1).data;
  return `#${[...rgba].map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}
