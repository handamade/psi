import { useEffect, useRef, useState } from "react";
import { Dithering } from "@paper-design/shaders-react";

/** The dots are drawn in this token; the ground is the page itself, left transparent.
 *  The accent tint is the fill Psi puts under accent-subtle controls, so the pattern
 *  follows the mode and any theme the console derives. */
const DOTS = "--psi-fill-tint-accent";

/** The drift's top speed, how long it lasts after the last touch, and the time constant
 *  it eases in and out with. */
const SPEED = 0.5;
const HOLD_MS = 1200;
const EASE_MS = 450;

/** A colour as a hex string, alpha included. The shader takes sRGB strings and Psi's
 *  tokens are OKLCH formulas, so the browser resolves the colour on a probe and one
 *  pixel converts it. */
function toHex(color: string, probe: HTMLElement): string | null {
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

/** The hero's background: Paper's dithering shader behind the header and the hero.
 *
 *  It stands still. It drifts while the pointer moves over the hero or the theme console
 *  is in use, and settles soon after. Its colour is the page's accent tint, so a derived
 *  theme re-tints it, and the console's lightness slider shifts it by the same delta as
 *  the swatches. Decoration only: under reduced motion it re-tints but never moves. */
export function HeroShader() {
  const root = useRef<HTMLDivElement>(null);
  const [dots, setDots] = useState<string | null>(null);
  const [speed, setSpeed] = useState(0);

  useEffect(() => {
    const el = root.current;
    // Astro wraps the island in its own element, so the band is found, not assumed.
    const band = el?.closest<HTMLElement>(".home-hero-band");
    if (!el || !band) return;

    let delta = 0;
    const read = () =>
      setDots(toHex(`oklch(from var(${DOTS}) calc(l + ${delta}) c h / alpha)`, el));

    // The drift: a level that eases towards 1 while something stirred it lately, else to 0.
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    let stirredAt = -Infinity;
    let level = 0;
    let frame = 0;
    let last = 0;
    const tick = (now: number) => {
      const target = now - stirredAt < HOLD_MS ? 1 : 0;
      // Eased by elapsed time, so it settles alike at 60 and 120 frames a second.
      level += (target - level) * (1 - Math.exp(-(now - last) / EASE_MS));
      last = now;
      if (target === 0 && level < 0.01) {
        level = 0;
        frame = 0;
        setSpeed(0);
        return;
      }
      setSpeed(Math.round(level * SPEED * 100) / 100);
      frame = requestAnimationFrame(tick);
    };
    const stir = () => {
      if (motion.matches) return;
      stirredAt = performance.now();
      if (!frame) {
        last = stirredAt;
        frame = requestAnimationFrame(tick);
      }
    };

    // The console's controls bubble their input to the band. The slider carries the delta.
    const onInput = (event: Event) => {
      const target = event.target;
      if (target instanceof HTMLInputElement && target.type === "range") {
        delta = Number(target.value) || 0;
        read();
      }
      stir();
    };
    // A derived theme, or a mode change, lands on the root element.
    const themes = new MutationObserver(() => {
      read();
      stir();
    });

    read();
    stir();
    themes.observe(document.documentElement, { attributes: true, attributeFilter: ["data-psi-theme", "style"] });
    band.addEventListener("pointermove", stir);
    band.addEventListener("input", onInput);
    band.addEventListener("submit", stir);

    return () => {
      cancelAnimationFrame(frame);
      themes.disconnect();
      band.removeEventListener("pointermove", stir);
      band.removeEventListener("input", onInput);
      band.removeEventListener("submit", stir);
    };
  }, []);

  return (
    <div className="hero-shader" ref={root} aria-hidden="true" data-ready={dots ? "" : undefined}>
      {dots && (
        <Dithering
          className="hero-shader-canvas"
          shape="simplex"
          type="4x4"
          size={4}
          scale={0.6}
          rotation={32}
          frame={173264}
          speed={speed}
          colorBack="#00000000"
          colorFront={dots}
        />
      )}
    </div>
  );
}
