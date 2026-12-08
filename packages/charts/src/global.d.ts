declare module "*.module.css" {
  const c: Record<string, string>;
  export default c;
}

// Ambient stub for the `process.env.NODE_ENV` dev-mode check in
// internal/stylesCheck.ts. Vite replaces the expression at build time; the
// package carries no `@types/node`, as psi-react does not (see its global.d.ts).
declare const process: { env: { NODE_ENV?: string } };
