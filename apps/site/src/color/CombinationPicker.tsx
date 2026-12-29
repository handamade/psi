import { useEffect, useState, type CSSProperties, type MouseEvent } from "react";
import { Button, CopyButton, IconCheck, IconDownload, useGridKeys } from "@handamade/psi-react";

import { announce } from "../lib/announce";
import { spread } from "../spread";
import { useBrand, useModePref, type Mode } from "../theme";
import { COMBINATIONS, brandOfCombination, slugOf, type Combination } from "./combinations";
import { cssOfPair, derived, viewOf, type Became, type View } from "./derived";
import { ThemeSample } from "./ThemeSample";
import { turnOf, wears } from "./wearing";

const MODES = ["light", "dark"] as const;
const pairOf = (c: Combination) => derived(brandOfCombination(c));

/** Three colors that become a theme (D236). A choice changes what is shown here, and the page only when asked. */
export function CombinationPicker({ first }: { first: View }) {
  const [, mode] = useModePref();
  const { brand, wear, reset } = useBrand();
  const [chosen, setChosen] = useState(COMBINATIONS[0]);
  const [view, setView] = useState(first);
  const keys = useGridKeys();
  const slug = slugOf(chosen.name);
  const made = brandOfCombination(chosen);
  const worn = wears(brand, made);

  const show = (c: Combination) => {
    setChosen(c);
    setView(viewOf(c, pairOf(c)));
  };
  // It opens on what the page came with.
  useEffect(() => {
    const c = COMBINATIONS.find((c) => wears(brand, brandOfCombination(c)));
    if (c) show(c);
  }, [brand]);
  const choose = (c: Combination) => {
    if (c === chosen) return;
    show(c);
    announce(`${c.name}, shown in light and dark`);
  };
  const toggle = (event: MouseEvent<HTMLElement>) => {
    const { off, turn } = turnOf(brand, made);
    if (off) spread(event.currentTarget, reset, turn);
    else {
      const pair = pairOf(chosen);
      spread(event.currentTarget, () => wear(pair, mode), turn);
    }
    announce(off ? "Back to Psi’s colors" : `This page wears ${chosen.name}`);
  };
  const download = async () => {
    try {
      const { buildThemeCss } = await import("@handamade/psi-tokens/theme");
      const url = URL.createObjectURL(new Blob([cssOfPair(pairOf(chosen), buildThemeCss)], { type: "text/css" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = `${slug}.css`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
      announce(`Downloaded ${slug}.css`);
    } catch {
      announce("Download failed");
    }
  };

  return (
    <div className="combinations" data-pagefind-ignore>
      <div {...keys} className="combination-list" role="group" aria-label="Combinations">
        {COMBINATIONS.map((c) => (
          <button
            key={c.name}
            type="button"
            className="combination"
            aria-current={c === chosen ? "true" : undefined}
            style={{ "--paper": c.paper, "--own-ink": c.ink, "--accent": c.accent } as CSSProperties}
            onClick={() => choose(c)}
          >
            {c.name}
            {c === chosen && <IconCheck size={16} aria-hidden="true" />}
          </button>
        ))}
      </div>

      <div className="theme-samples">
        {MODES.map((m) => (
          <ThemeSample key={m} mode={m} name={chosen.name} colors={view.colors[m]} />
        ))}
      </div>

      <table className="became">
        <caption>What became of the three colors</caption>
        <thead>
          <tr><th scope="col">Color</th><th scope="col">Light</th><th scope="col">Dark</th></tr>
        </thead>
        <tbody>
          {view.parts.map(({ part, given, ...in_ }) => (
            <tr key={part}>
              <th scope="row"><Value where={part} hex={given} /></th>
              {MODES.map((m: Mode) => <td key={m}><Value {...in_[m]} /></td>)}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="became-proof">
        {`Measured: ${view.pairs} pairs of text and background in each theme. The least contrast is ${view.lowest.light.toFixed(2)}:1 in light and ${view.lowest.dark.toFixed(2)}:1 in dark, and level AA asks for 4.5:1.`}
      </p>

      <div className="combination-actions">
        <Button variant="accent" size={40} onClick={toggle}>{worn ? "Back to Psi’s colors" : "Wear it on this page"}</Button>
        <Button variant="neutral-subtle" size={40} iconStart={<IconDownload size={16} />} onClick={download}>Download the CSS</Button>
        <CopyButton
          variant="neutral-subtle"
          size={40}
          label="Copy the build script"
          value={view.script}
          onCopy={(result) => announce(result === "copied" ? `Copied ${slug}.mjs` : "Copy failed")}
        />
      </div>
    </div>
  );
}

function Value({ where, hex }: Became) {
  return (
    <span className="became-value">
      <span className="became-chip" style={{ "--sample": hex } as CSSProperties} />
      <span>{where}<br /><code>{hex}</code></span>
    </span>
  );
}
