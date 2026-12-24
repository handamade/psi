import { PointTooltip } from "@handamade/psi-react";
import { useState, type ReactNode, type Ref } from "react";
import type { ActivePoint } from "./useActivePoint";
import { LayoutProbe } from "./useChartLayout";
import styles from "./chart.module.css";

export interface PlotProps {
  label: string;
  keysLabel: string;
  active: ActivePoint;
  readout: string;
  tooltip: { x: number; y: number; content: ReactNode } | null;
  measureRef: Ref<HTMLDivElement>;
  layoutRef: Ref<HTMLSpanElement>;
  announce?: boolean;
  onAnnounce?: (message: string) => void;
  children: ReactNode;
}

/** The focusable plot: one tab stop; arrow keys move between categories; PointTooltip shows the values and announces them on a key, never on a pointer move (D165). New data under a point a key chose changes the tooltip and says nothing (D187). */
export function Plot({ label, keysLabel, active, readout, tooltip, measureRef, layoutRef, announce, onAnnounce, children }: PlotProps) {
  const [spoken, setSpoken] = useState({ presses: 0, line: "" });
  if (active.byKey && spoken.presses !== active.presses) setSpoken({ presses: active.presses, line: readout });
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
      <LayoutProbe probeRef={layoutRef} />
      <PointTooltip
        open={tooltip !== null}
        x={tooltip?.x ?? 0}
        y={tooltip?.y ?? 0}
        announce={active.byKey ? spoken.line : ""}
        liveRegion={announce}
        onAnnounce={onAnnounce}
        onDismiss={active.clear}
      >
        {tooltip?.content}
      </PointTooltip>
    </div>
  );
}
