import { useState, type ComponentType } from "react";
import * as psi from "@handamade/psi-react";
import { CopyButton, Field, Input, Text } from "@handamade/psi-react";

import { announce } from "../lib/announce";
import { iconImport, matchIcons, type IconEntry } from "../lib/icons";

const drawn = psi as unknown as Record<string, ComponentType<{ size?: number }>>;

/** The icons page's list (D217). Every icon is in the server's HTML, so the page
 * and the site search have the whole list without JavaScript. */
export function IconGrid({ icons }: { icons: IconEntry[] }) {
  const [query, setQuery] = useState("");
  const found = matchIcons(icons, query);
  return (
    <>
      <div className="icon-search" data-pagefind-ignore>
        <Field label="Search icons" description={`${found.length} of ${icons.length}`}>
          <Input
            type="search"
            value={query}
            onChange={(e) => {
              const next = e.currentTarget.value;
              setQuery(next);
              const n = matchIcons(icons, next).length;
              announce(n === 0 ? "No icons" : `${n} ${n === 1 ? "icon" : "icons"}`);
            }}
          />
        </Field>
      </div>
      {found.length === 0 ? (
        <Text tone="secondary">No icon matches. Try another word, such as what the icon is for.</Text>
      ) : (
        <ul className="icon-grid">
          {found.map(({ name, keywords }) => {
            const Icon = drawn[name];
            return (
              <li key={name} className="icon-cell" title={keywords.join(", ")}>
                <Icon size={24} />
                <code>{name}</code>
                <CopyButton
                  value={iconImport(name)}
                  label="Copy import"
                  aria-label={`Copy import of ${name}`}
                  size={24}
                  onCopy={(result) => announce(result === "copied" ? "Copied" : "Copy failed")}
                />
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
