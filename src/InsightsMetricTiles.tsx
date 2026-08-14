// ─── Metric tiles ──────────────────────────────────────────────────────────────
// Ported from spotlight-listings-for-teams/src/MetricTiles.tsx unchanged apart
// from importing from insightsSeries. A `<dl>` rather than four divs — each tile
// is a term/value pair, and a visually-hidden full sentence backs the
// abbreviated value and arrow-glyph trend tag for screen readers.

import { Tag, Tooltip } from '@rdc-npm/rdc-ui-v4'
import { IconInfo, IconTrendsDown, IconTrendsUp } from '@rdc-npm/rdc-ui-v4/illustrations'
import { css } from 'styled-system/css'
import { hstack, vstack } from 'styled-system/patterns'
import {
  METRIC_LABEL,
  abbreviateCount,
  overWindowPhrase,
  type MetricKey,
  type MetricSummary,
} from './insightsSeries'
import { bareButton } from './buttonReset'

/** Not in Figma — the info icon has no open tooltip in the design, so the
 * copy is written here in the client-surface voice: plain, specific. */
const METRIC_TOOLTIP: Record<MetricKey, string> = {
  searchAppearances:
    'How many times this listing appeared in buyer search results on Realtor.com.',
  views: 'How many times buyers opened this listing’s detail page.',
  saves: 'How many buyers saved this listing to their favorites.',
  shares: 'How many times buyers shared this listing.',
}

function tileScreenReaderText(summary: MetricSummary, timeframe: number): string {
  const direction = summary.trendPercent >= 0 ? 'above' : 'below'
  return (
    `${summary.total.toLocaleString('en-US')} ${overWindowPhrase(timeframe)}, ` +
    `${Math.abs(summary.trendPercent)} percent ${direction} similar listings.`
  )
}

function MetricTile({
  summary,
  timeframe,
}: {
  summary: MetricSummary
  timeframe: number
}) {
  const up = summary.trendPercent >= 0
  const label = METRIC_LABEL[summary.metric]

  return (
    <div className={vstack({ alignItems: 'flex-start', gap: '200' })}>
      <dt className={hstack({ gap: '100', alignItems: 'center' })}>
        <span className={css({ textStyle: 'bodyMd', fontWeight: 'medium', color: 'text.base' })}>
          {label}
        </span>
        <Tooltip body={METRIC_TOOLTIP[summary.metric]} placement="top">
          <button
            type="button"
            aria-label={`About ${label}`}
            className={css({
              ...bareButton,
              color: 'text.alternate',
              display: 'inline-flex',
              alignItems: 'center',
              borderRadius: '200',
              _hoverSupported: { color: 'text.base' },
            })}
          >
            <IconInfo size={2} />
          </button>
        </Tooltip>
      </dt>

      <dd className={vstack({ alignItems: 'flex-start', gap: '200' })}>
        <span aria-hidden="true" className={css({ textStyle: 'headingLg', color: 'text.base' })}>
          {abbreviateCount(summary.total)}
        </span>
        <span aria-hidden="true">
          <Tag
            dataColor={up ? 'greenSubtle' : 'redSubtle'}
            startIcon={up ? <IconTrendsUp size={2} /> : <IconTrendsDown size={2} />}
          >
            {Math.abs(summary.trendPercent)}% vs. similar
          </Tag>
        </span>
        <span className={css({ srOnly: true })}>{tileScreenReaderText(summary, timeframe)}</span>
      </dd>
    </div>
  )
}

export interface MetricTilesProps {
  summaries: MetricSummary[]
  timeframe: number
}

export function MetricTiles({ summaries, timeframe }: MetricTilesProps) {
  return (
    <dl className={css({ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '500', m: '0' })}>
      {summaries.map(summary => (
        <MetricTile key={summary.metric} summary={summary} timeframe={timeframe} />
      ))}
    </dl>
  )
}
