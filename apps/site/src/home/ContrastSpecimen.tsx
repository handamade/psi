import { useEffect, useRef, useState } from "react";
import { contrastOf } from "@handamade/psi-tokens/generate";

/** The inks the specimen reads. The last is not a token: it is a mix made to
 * sit under the gate, so the card shows what a failure looks like. */
const INKS = [
  ["fgPrimary", "var(--psi-fg-primary)"],
  ["fgAccent", "var(--psi-fg-accent)"],
  ["fgSecondary", "var(--psi-fg-secondary)"],
  ["a failing ink", "color-mix(in oklab, var(--psi-fg-primary) 34%, var(--psi-bg-primary))"],
] as const;

const AA = 4.5;

const hex = (data: Uint8ClampedArray) => "#" + [data[0], data[1], data[2]].map((v) => v.toString(16).padStart(2, "0")).join("");

/** Ratios read off the page as it is painted: the canvas composites each ink
 * over the card's own surface, so an ink with alpha is measured as it shows,
 * and Psi's one WCAG function does the arithmetic. */
export function ContrastSpecimen() {
  const root = useRef<HTMLDivElement>(null);
  const [ratios, setRatios] = useState<(number | null)[]>(INKS.map(() => null));

  useEffect(() => {
    const el = root.current;
    const ctx = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
    if (!el || !ctx) return;
    const measure = () => {
      const surface = getComputedStyle(el).backgroundColor;
      const paint = (ink?: string) => {
        ctx.clearRect(0, 0, 1, 1);
        ctx.fillStyle = surface;
        ctx.fillRect(0, 0, 1, 1);
        if (ink) {
          ctx.fillStyle = ink;
          ctx.fillRect(0, 0, 1, 1);
        }
        return hex(ctx.getImageData(0, 0, 1, 1).data);
      };
      const ground = paint();
      setRatios(Array.from(el.querySelectorAll<HTMLElement>("[data-ink]"), (s) => contrastOf(paint(getComputedStyle(s).color), ground)));
    };
    measure();
    // A mode switch sets data-psi-theme; a derived brand writes inline --psi-* properties.
    const seen = new MutationObserver(measure);
    seen.observe(document.documentElement, { attributes: true, attributeFilter: ["data-psi-theme", "style"] });
    const os = window.matchMedia("(prefers-color-scheme: dark)");
    os.addEventListener("change", measure);
    return () => {
      seen.disconnect();
      os.removeEventListener("change", measure);
    };
  }, []);

  return (
    <div className="spec-contrast spec-swatches" ref={root}>
      {INKS.map(([name, color], i) => {
        const ratio = ratios[i];
        const fails = ratio !== null && ratio < AA;
        return (
          <div className="swatch" key={name} data-fails={fails || undefined}>
            <span className="swatch-chip" data-ink data-made-to-fail={i === INKS.length - 1 || undefined} style={{ color }} aria-hidden="true">Aa</span>
            <span className="swatch-name">{name}</span>
            <span className="swatch-note">{ratio === null ? "–" : `${ratio.toFixed(1)} : 1`} {ratio !== null && (fails ? "✗" : "✓")}</span>
            {fails && <span className="swatch-note">stops the build</span>}
          </div>
        );
      })}
    </div>
  );
}
