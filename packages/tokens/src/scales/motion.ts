import { springToLinear, type SpringParams } from "./spring.js";

/** Motion duration scale in ms (WS3). Zeroed under prefers-reduced-motion (D30). */
export const durationScale = [150, 200, 350, 450, 600] as const;

/** The springs behind the easings of the same name (D229), as physics. The curve is
 * worked out from them, so change these and never the curve. `spring` passes its
 * target by about 4% and settles in about 345ms. */
export const springs = {
  spring: { stiffness: 420, damping: 29.4 },
} as const satisfies Record<string, SpringParams>;

/** Named easing curves. `soft` is the signature glide (portfolio thumbnails/cards). */
export const easings = {
  standard: "ease",
  "in-out": "ease-in-out",
  soft: "cubic-bezier(0.2, 0.6, 0.2, 1)",
  spring: springToLinear(springs.spring).easing,
} as const;

/** What a spring is in a browser that does not know `linear()` (D229). */
export const springFallback = "soft" satisfies keyof typeof easings;

/** The press (D229): how far each side of a pressed control comes in, in px. The
 * same distance for a small control and a wide one, up to a tenth of its size.
 * Button, IconButton, Chip and a Card with a CardAction read it, and Switch's thumb
 * stretches by twice as much.
 *
 * 0px under prefers-reduced-motion. A theme may set it through
 * `componentOverrides` (`"press-give"`), to a px length from 0px, which turns
 * every give off, to 4px; the theme gate refuses the rest. */
export const pressGive = 2;

export interface MotionPreset {
  duration: (typeof durationScale)[number];
  ease: keyof typeof easings;
  /** What the motion is for: the question a component author answers to pick one. */
  intent: string;
}

/** Motion presets (D141): a duration and an easing chosen together, named by
 * intent. Each is emitted as two tokens, `--psi-motion-<name>-duration` and
 * `--psi-motion-<name>-ease`, that alias the scale, so reduced motion (D30)
 * reaches them through the duration and a component's own motion tokens can
 * point at each half. Every transition in Psi's component CSS binds one;
 * what never ends, Skeleton's pulse (D86) and the loader's turn (D184), and
 * `.psi-media-tint` (D35) stay on the scale. */
export const motionPresets = {
  feedback: {
    duration: 150,
    ease: "standard",
    intent: "A control answers a pointer or a key: a colour, a border, an outline, a chevron's turn.",
  },
  move: {
    duration: 200,
    ease: "soft",
    intent: "Something enters, leaves or changes size: a dialog, a drawer, a toast, a sidebar.",
  },
  emphasis: {
    duration: 350,
    ease: "standard",
    intent: "A deliberate, noticeable change that draws the eye to one thing, such as a card's hover lift.",
  },
  settle: {
    duration: 350,
    ease: "spring",
    intent: "Something travels to a new place and lands there, or is let go: a switch's thumb, a mark that slides, a button after a press. For translate, scale or rotate only.",
  },
} as const satisfies Record<string, MotionPreset>;

export type MotionPresetName = keyof typeof motionPresets;
