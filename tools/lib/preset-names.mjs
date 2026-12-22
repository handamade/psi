/** The names a published preset needs from `pkg`, those it renders or calls
 * apart from those it only types with. A preset that is a module
 * says so in its import lines; its JSX and its type arguments
 * (`useRef<HTMLDivElement>`) also name things that are its own or the DOM's
 * (D169). A bare JSX preset has no imports, so its tags are the list. */
export function presetNames(preset, pkg) {
  if (!preset.startsWith("import ")) {
    const values = [...new Set([...preset.matchAll(/<([A-Z][A-Za-z0-9]*)/g)].map((m) => m[1]))];
    return { values, types: [] };
  }
  const values = new Set();
  const types = new Set();
  for (const [, list, from] of preset.matchAll(/^import \{ ([^}]+) \} from "([^"]+)";$/gm)) {
    if (from !== pkg) continue;
    for (const name of list.split(",").map((n) => n.trim())) {
      if (name.startsWith("type ")) types.add(name.slice("type ".length));
      else values.add(name);
    }
  }
  return { values: [...values], types: [...types] };
}
