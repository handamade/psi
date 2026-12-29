import { useState, type CSSProperties } from "react";
import {
  Button, Card, Checkbox, Chip, Field, InlineAlert, Input, Link, Meter, SegmentedControl, Segment, Stack, StatusTag, Switch, Text,
} from "@handamade/psi-react";

import type { Mode } from "../theme";

/** Real components in one theme of a combination: `data-psi-theme` gives its base, and `colors` what the brand changes. */
export function ThemeSample({ mode, name, colors }: { mode: Mode; name: string; colors: Record<string, string> }) {
  const [plan, setPlan] = useState("month");
  const [quiet, setQuiet] = useState(false);
  return (
    <div className="example-preview theme-sample" data-psi-theme={mode} style={colors as CSSProperties} role="group" aria-label={`${name}, ${mode}`}>
      <Stack gap={16}>
        <Stack gap={4}>
          <Text as="h3" size={18} weight="medium">The Tuesday market</Text>
          <Text size={14} tone="secondary">
            Forty stalls by the river, from eight in the morning. <Link href="#combinations">See who comes</Link>
          </Text>
        </Stack>
        <SegmentedControl aria-label={`Pay by, ${mode}`} size={32} value={plan} onValueChange={setPlan} fill>
          <Segment value="day">Day</Segment>
          <Segment value="month">Month</Segment>
          <Segment value="year">Year</Segment>
        </SegmentedControl>
        <Card>
          <Stack gap={12}>
            <Stack direction="row" gap={8}>
              <StatusTag status="success" subtle>Paid</StatusTag>
              <StatusTag status="warning" subtle>Due soon</StatusTag>
              <StatusTag status="danger" subtle>Late</StatusTag>
            </Stack>
            <Meter label="Stalls taken" value={31} max={40} valueText="31 of 40" />
          </Stack>
        </Card>
        <Field label="Stall name">
          <Input size={40} placeholder="Bread and honey" />
        </Field>
        <Stack gap={8}>
          <Checkbox defaultChecked>I bring my own table</Checkbox>
          <Switch checked={quiet} onChange={(e) => setQuiet(e.currentTarget.checked)}>Remind me on Monday</Switch>
        </Stack>
        <Stack direction="row" gap={8}>
          <Chip size={32} defaultSelected>Bread</Chip>
          <Chip size={32}>Flowers</Chip>
        </Stack>
        <InlineAlert variant="neutral" title="Rain is likely">Bring a cover for your stall.</InlineAlert>
        <div className="theme-sample-actions">
          <Button variant="accent" size={40}>Book a stall</Button>
          <Button variant="accent-subtle" size={40}>Share</Button>
          <Button variant="outline" size={40}>Not now</Button>
        </div>
      </Stack>
    </div>
  );
}
