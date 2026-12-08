import { Segment, SegmentedControl, TabPanel, Tabs, TabsBar, Text } from "@handamade/psi-react";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { cx } from "./cx";
import { Legend, type LegendItem } from "./Legend";
import { checkStyles } from "./stylesCheck";
import type { ChartView } from "../types";
import styles from "./chart.module.css";

export interface ChartFrameProps {
  label: string;
  titleAs: "span" | "h2" | "h3" | "h4";
  view?: ChartView;
  defaultView?: ChartView;
  onViewChange?: (view: ChartView) => void;
  legend?: LegendItem[];
  empty: boolean;
  emptyLabel: string;
  chartTabLabel: string;
  tableTabLabel: string;
  table: ReactNode;
  className?: string;
  children: ReactNode;
}

/** A chart's frame (D166): a figure named by its title, with D165's TabsBar holding the title, the legend and the Chart/Table switch. */
export function ChartFrame(props: ChartFrameProps) {
  const { label, titleAs, view, defaultView, onViewChange, legend, empty, emptyLabel, chartTabLabel, tableTabLabel, table, className, children } = props;
  const titleId = useId();
  const figureRef = useRef<HTMLElement>(null);
  const [own, setOwn] = useState<ChartView>(defaultView ?? "chart");
  const current = view ?? own;
  useEffect(() => {
    if (figureRef.current) checkStyles(figureRef.current);
  }, []);
  const change = (next: string) => {
    const v = next as ChartView;
    if (view === undefined) setOwn(v);
    onViewChange?.(v);
  };
  const title = (
    <Text as={titleAs} id={titleId} size={14} weight="medium" className={styles.title}>
      {label}
    </Text>
  );
  return (
    <figure ref={figureRef} className={cx(styles.chart, className)} aria-labelledby={titleId}>
      {empty ? (
        <>
          {title}
          <p className={styles.empty}>{emptyLabel}</p>
        </>
      ) : (
        <Tabs value={current} onValueChange={change}>
          <TabsBar>
            {title}
            {legend && legend.length > 0 ? <Legend items={legend} /> : null}
            <SegmentedControl aria-label={`${label}: view`} size={24}>
              <Segment value="chart">{chartTabLabel}</Segment>
              <Segment value="table">{tableTabLabel}</Segment>
            </SegmentedControl>
          </TabsBar>
          <TabPanel value="chart">{children}</TabPanel>
          <TabPanel value="table">{table}</TabPanel>
        </Tabs>
      )}
    </figure>
  );
}
