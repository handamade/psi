import { useCallback, useEffect, useState } from "react";
import { defaultState } from "./defaults.js";
import type { LabState } from "./types.js";
import { decode, encode } from "./url.js";

const BAD_HASH = "The link's saved state couldn't be read, so the lab started fresh.";

function initial(): { state: LabState; notice: string | null } {
  const hash = window.location.hash;
  if (!hash) return { state: defaultState(), notice: null };
  const decoded = decode(hash);
  return decoded ? { state: decoded, notice: null } : { state: defaultState(), notice: BAD_HASH };
}

export function useLabState() {
  const [{ state, notice }, set] = useState(initial);
  const update = useCallback((fn: (s: LabState) => LabState) => set((cur) => ({ state: fn(cur.state), notice: cur.notice })), []);
  useEffect(() => {
    // replaceState, so the back button doesn't walk every slider move.
    history.replaceState(null, "", `#${encode(state)}`);
    document.documentElement.dataset.psiTheme = state.theme;
  }, [state]);
  return { state, update, notice };
}
