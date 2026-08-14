// ─── Contextual callout ────────────────────────────────────────────────────────
// Ported from spotlight-listings-for-teams/src/PerformanceCallout.tsx. Yellow
// warning under the chart when the selected metric is underperforming, with a
// "Promote listing" link. `InlineMessage`, not `CalloutCard` — Figma's filled
// banner with a leading icon, bold heading, body copy, and a link matches
// `InlineMessage`'s shape (`styleType` for the color + icon, `title` for the
// heading); `CalloutCard` puts media on the right and has no color variants.
//
// Divergence: the source file also had a blue "Sold" banner variant and a
// `blockedReason` (completeness / promotion-bank) tooltip on the link, both
// backed by a promotion flow this project doesn't have — no listing reaches the
// Insights tab from the Sold tab here (see src/ListingsScreen.tsx, whose Sold
// rows don't open the detail page), and there's no promotion bank to exhaust.
// `onPromote` is left a no-op, consistent with the header's own inert
// "Promote listing" button.

import { InlineMessage, Link } from '@rdc-npm/rdc-ui-v4'
import { IconZap } from '@rdc-npm/rdc-ui-v4/illustrations'
import { css } from 'styled-system/css'
import { vstack } from 'styled-system/patterns'
import { METRIC_LABEL, overWindowPhrase, type MetricKey } from './insightsSeries'

/** Figma's heading title-cases the metric: "falling behind in Search Appearances". */
function titleCaseMetric(metric: MetricKey): string {
  return METRIC_LABEL[metric]
    .split(' ')
    .map(word => word[0].toUpperCase() + word.slice(1))
    .join(' ')
}

export interface UnderperformanceCalloutProps {
  metric: MetricKey
  /** A plain day count — "Since promoted" windows to an arbitrary length. */
  timeframe: number
  onPromote: () => void
}

export function UnderperformanceCallout({ metric, timeframe, onPromote }: UnderperformanceCalloutProps) {
  const windowPhrase = overWindowPhrase(timeframe)

  return (
    <InlineMessage
      styleType="warning"
      title={`Your listing is falling behind in ${titleCaseMetric(metric)}`}
    >
      <span className={vstack({ alignItems: 'flex-start', gap: '400' })}>
        <span className={css({ textStyle: 'bodyMd', color: 'text.base' })}>
          {METRIC_LABEL[metric]} are below similar homes {windowPhrase}. Promoting your listing can
          help it stand out and get seen by more buyers.
        </span>
        <Link onClick={onPromote} startIcon={<IconZap size={2.5} />}>
          Promote listing
        </Link>
      </span>
    </InlineMessage>
  )
}
