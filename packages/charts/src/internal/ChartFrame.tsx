import { Segment, SegmentedControl, TabPanel, Tabs, TabsBar, Text } from "@handamade/psi-react";
import { memo, useEffect, useId, useImperativeHandle, useRef, useState, type ReactNode, type Ref } from "react";
import { cx } from "./cx";
import { Legend, type LegendItem } from "./Legend";
import { checkStyles } from "./stylesCheck";
import type { ChartView } from "../types";
import type { ChartWords } from "./useChartSettings";
import styles from "./chart.module.css";

export interface ChartFrameProps {
  label: string;
  titleAs: "span" | "h2" | "h3" | "h4";
  view?: ChartView;
  defaultView?: ChartView;
  onViewChange?: (view: ChartView) => void;
  legend?: LegendItem[];
  /** A legend of the chart's own, whose keys are no series (D224). */
  legendList?: ReactNode;
  empty: boolean;
  words: Pick<ChartWords, "emptyLabel" | "chartTabLabel" | "tableTabLabel" | "viewLabel">;
  table: ReactNode;
  className?: string;
  ref?: Ref<HTMLElement>;
  children: ReactNode;
}

/** Keeps what it last drew while it is hidden, and is brought up to date as it is shown (D187). The table is most of a chart's work, and it stays in the page for both views. */
const WhileShown = memo(
  function WhileShown({ children }: { shown: boolean; children: ReactNode }) {
    return children;
  },
  (before, after) => !before.shown && !after.shown,
);

/** A chart's frame (D166): a figure named by its title, with D165's TabsBar holding the title, the legend and the Chart/Table switch. */
export function ChartFrame(props: ChartFrameProps) {
  const { label, titleAs, view, defaultView, onViewChange, legend, legendList, empty, words, table, className, ref, children } = props;
  const titleId = useId();
  const figureRef = useRef<HTMLElement>(null);
  useImperativeHandle(ref, () => figureRef.current!, []);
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
          <p className={styles.empty}>{words.emptyLabel}</p>
        </>
      ) : (
        <Tabs value={current} onValueChange={change}>
          <TabsBar>
            {title}
            {legend && legend.length > 0 ? <Legend items={legend} /> : legendList}
            <SegmentedControl aria-label={words.viewLabel(label)} size={24}>
              <Segment value="chart">{words.chartTabLabel}</Segment>
              <Segment value="table">{words.tableTabLabel}</Segment>
            </SegmentedControl>
          </TabsBar>
          <TabPanel value="chart">{children}</TabPanel>
          <TabPanel value="table">
            <WhileShown shown={current === "table"}>{table}</WhileShown>
          </TabPanel>
        </Tabs>
      )}
    </figure>
  );
}
