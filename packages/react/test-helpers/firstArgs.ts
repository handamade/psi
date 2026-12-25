/** Hands a spy the first arguments only, for a test that is not about the rest. */
export const firstArgs =
  (count: number, spy: (...args: any[]) => unknown) => // eslint-disable-line @typescript-eslint/no-explicit-any
  (...args: unknown[]): void =>
    void spy(...args.slice(0, count));
