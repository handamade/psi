import type { Specimen } from "@handamade/psi-docs/specimen";

const modules = import.meta.glob<{ default: Specimen }>("../../../../packages/docs/specimens/*.tsx", { eager: true });

export const specimens: Record<string, Specimen> = Object.fromEntries(
  Object.entries(modules).map(([path, mod]) => [path.match(/\/([^/]+)\.tsx$/)![1], mod.default]),
);
