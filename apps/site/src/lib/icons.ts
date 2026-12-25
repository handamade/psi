export interface IconEntry {
  name: string;
  keywords: string[];
}

export const iconImport = (name: string): string => `import { ${name} } from "@handamade/psi-react";`;

/** Icons whose name or keywords hold every word of the search. */
export function matchIcons<T extends IconEntry>(icons: T[], query: string): T[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  return icons.filter((i) => {
    const text = [i.name, ...i.keywords].join(" ").toLowerCase();
    return words.every((w) => text.includes(w));
  });
}
