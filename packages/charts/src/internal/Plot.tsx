import { PointTooltip } from "@handamade/psi-react";
import type { ReactNode, Ref } from "react";
import type { ActivePoint } from "./useActivePoint";
import styles from "./chart.module.css";

export interface PlotProps {
  label: string;
  keysLabel: string;
  active: ActivePoint;
  readout: string;
  tooltip: { x: number; y: number; content: ReactNode } | null;
  measureRef: Ref<HTMLDivElement>;
  announce?: boolean;
  onAnnounce?: (message: string) => void;
  children: ReactNode;
}

/** The focusable plot: one tab stop; arrow keys move between categories; PointTooltip shows the values and announces them on a key, never on a pointer move (D165). */
export function Plot({ label, keysLabel, active, readout, tooltip, measureRef, announce, onAnnounce, children }: PlotProps) {
  return (
    <div
      ref={measureRef}
      className={styles.plot}
      role="group"
      tabIndex={0}
      aria-label={`${label}. ${keysLabel}`}
      onKeyDown={active.onKeyDown}
      onBlur={active.clear}
      onPointerLeave={active.leave}
    >
      {children}
      <PointTooltip
        open={tooltip !== null}
        x={tooltip?.x ?? 0}
        y={tooltip?.y ?? 0}
        announce={active.byKey ? readout : ""}
        liveRegion={announce}
        onAnnounce={onAnnounce}
        onDismiss={active.clear}
      >
        {tooltip?.content}
      </PointTooltip>
    </div>
  );
}
