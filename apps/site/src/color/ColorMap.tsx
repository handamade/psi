import { useEffect, useMemo, useState, type CSSProperties, type MouseEvent } from "react";
import { Button, CopyButton, IconCheck, useGridKeys } from "@handamade/psi-react";

import { announce } from "../lib/announce";
import { spread } from "../spread";
import { readStoredBrand, useBrand, useModePref, type Mode } from "../theme";
import { COMBINATIONS, slugOf } from "./combinations";
import { derived } from "./derived";
import { HUES, STEPS, brandOf, inkOn, type ColorMaps, type Swatch } from "./map";

/** Both modes' colors, for color-map.css to choose from: the page's mode is known before React runs. */
const both = (name: string, light: string, dark: string) => ({ [`--${name}-light`]: light, [`--${name}-dark`]: dark });

/** Which level of WCAG a column is, where it is one for text. */
const LEVEL: Record<number, string> = { 4.5: "AA", 7: "AAA" };
const BLUE: [number, number] = [HUES.findIndex((h) => h.hue === 260), STEPS.findIndex((s) => s.ratio === 4.5)];
const PSI = "psi";

const nameOf = (s: Swatch) => `${s.name} ${s.step}`;

/** What the page wears, in words. `fill` is what its buttons are painted in. */
function wornWords(name: string | undefined, worn: Swatch | undefined, fill: string | undefined): string {
  if (!name) return "This page wears Psi’s own colors.";
  if (!worn) {
    const combination = COMBINATIONS.find((c) => slugOf(c.name) === name);
    return combination ? `This page wears ${combination.name}, a combination.` : "This page wears a theme from the home page.";
  }
  const moved = fill && fill !== worn.hex ? ` ${worn.hex} cannot be a button here, so its buttons are ${fill}.` : "";
  return `This page wears ${nameOf(worn)}.${moved}`;
}

/** The map (D236): a table of buttons with one Tab stop, and under it the swatch used last. */
export function ColorMap({ maps }: { maps: ColorMaps }) {
  const [, mode] = useModePref();
  const { brand, wear, reset } = useBrand();
  const [[row, column], setAt] = useState(BLUE);
  const keys = useGridKeys();
  const shown = maps[mode].rows[row][column];
  const { use } = STEPS[column];

  const all = useMemo(() => [maps.light, maps.dark].flatMap((m) => m.rows.flat()), [maps]);
  const worn = all.find((s) => s.id === brand?.name);
  const fill = useMemo(() => (brand ? readStoredBrand()?.caches[mode]["--psi-fill-accent"] : undefined), [brand, mode]);

  // The bar opens on what the page came with.
  useEffect(() => {
    if (worn) setAt([HUES.findIndex((h) => h.hue === worn.hue), STEPS.findIndex((s) => s.ratio === worn.step)]);
  }, [worn]);

  const takeOff = (from: Element) => {
    spread(from, reset, { from: brand?.name ?? PSI, to: PSI });
    announce("Back to Psi’s colors");
  };
  const press = (event: MouseEvent<HTMLButtonElement>, s: Swatch) => {
    const from = event.currentTarget;
    if (s.id === brand?.name) return takeOff(from);
    // A swatch is a color and not a shape: the corners stay as they are.
    const pair = derived(brandOf(s, mode, brand?.radius ?? 8));
    spread(from, () => wear(pair, mode), { from: brand?.name ?? PSI, to: s.id });
    announce(wornWords(s.id, s, pair[mode].resolved.fillAccent.hex));
  };

  return (
    <div className="color-map" data-pagefind-ignore>
      <div className="color-map-plate" style={{ ...both("ground", maps.light.ground, maps.dark.ground), ...both("ink", maps.light.ink, maps.dark.ink) } as CSSProperties}>
        <table className="color-map-table">
          <caption className="psi-sr-only">Colors by hue and by contrast against Psi’s {mode} page. The arrow keys move between them.</caption>
          <thead>
            <tr>
              <th scope="col"><span className="psi-sr-only">Hue</span></th>
              {STEPS.map(({ ratio }) => (
                <th key={ratio} scope="col">
                  {ratio}
                  <span className="psi-sr-only"> to 1</span>
                  <span className="color-map-level">{LEVEL[ratio]}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody {...keys}>
            {maps[mode].rows.map((swatches, r) => (
              <tr key={HUES[r].name}>
                <th scope="row">{HUES[r].name}</th>
                {swatches.map((s, c) => {
                  const [light, dark] = [maps.light.rows[r][c].hex, maps.dark.rows[r][c].hex];
                  const pressed = s.id === brand?.name;
                  return (
                    <td key={s.step}>
                      <button
                        type="button"
                        className="color-swatch"
                        style={{ ...both("swatch", light, dark), ...both("on", inkOn(s.step, "light"), inkOn(s.step, "dark")) } as CSSProperties}
                        data-light={light}
                        data-dark={dark}
                        aria-label={`${s.name}, ${s.step} to 1, ${s.hex}`}
                        aria-pressed={pressed}
                        onFocus={() => setAt([r, c])}
                        onClick={(event) => {
                          // Safari gives a pressed button no focus.
                          setAt([r, c]);
                          press(event, s);
                        }}
                      >
                        {pressed && <IconCheck size={16} aria-hidden="true" />}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Chosen shown={shown} mode={mode} use={use} words={wornWords(brand?.name, worn, fill)} onReset={brand ? takeOff : undefined} />
    </div>
  );
}

const copied = (result: "copied" | "failed") => announce(result === "copied" ? "Copied" : "Copy failed");

/** `color-bar` stays in view while the map scrolls under it. On a phone the rest would hide the map, so it waits below. */
function Chosen({ shown, mode, use, words, onReset }: { shown: Swatch; mode: Mode; use: string; words: string; onReset?: (from: Element) => void }) {
  return (
    <div className="color-chosen" role="group" aria-label="Chosen color">
      <div className="color-bar">
        <div className="color-bar-sample" style={{ "--sample": shown.hex, "--sample-wide": shown.wide ?? shown.hex } as CSSProperties} />
        <div className="color-bar-name">
          <div className="color-bar-title">{nameOf(shown)}</div>
          <div className="color-bar-use">{`${shown.ratio.toFixed(2)}:1 on the ${mode} page. ${use}.`}</div>
        </div>
        <CopyButton size={32} variant="neutral-subtle" value={shown.hex} label={shown.hex} aria-label={`${shown.hex}, copy`} onCopy={copied} />
      </div>
      <div className="color-values">
        <CopyButton size={24} variant="neutral-subtle" value={shown.oklch} label={shown.oklch} aria-label={`${shown.oklch}, copy`} onCopy={copied} />
        {shown.wide && <CopyButton size={24} variant="neutral-subtle" value={shown.wide} label={`P3 ${shown.wide}`} aria-label={`P3 ${shown.wide}, copy the wide-gamut color`} onCopy={copied} />}
      </div>
      <div className="color-worn">
        <div className="color-worn-words">{words}</div>
        {/* It stays, turned off, so that the focus is not lost with it. */}
        <Button size={32} variant="outline" aria-disabled={!onReset} onClick={(event) => onReset?.(event.currentTarget)}>
          Back to Psi’s colors
        </Button>
      </div>
    </div>
  );
}
