// ─── Spotlight Email engagement ────────────────────────────────────────────────
// Ported from spotlight-listings-for-teams/src/EmailEngagement.tsx — the second
// Insights card (Figma `30-email-engagement-2x.png`, placement in
// `31-insights-promoted-full.png`): three email metrics and a neutral callout.
//
// **Promoted listings only.** The guard is `getEmailEngagement` returning
// `null`, keyed on `isActivelyPromoted` — the same predicate the chart's
// promotion marker uses — so this card and the chart can't disagree about
// whether a campaign is running.
//
// Its timeframe is deliberately its own state, not shared with the Listing
// performance card above — "how are buyers finding this listing" and "how is
// the email performing" are different questions, and comparing a 60-day email
// window against a 7-day traffic window is legitimate.
//
// Three differences from the metric tiles above, all from Figma: three metrics
// spread across the full width rather than a 4-up grid; no trend tags; a neutral
// gray callout with a trending-up icon rather than the yellow warning.

import { useState } from 'react'
import { Card, InlineMessage, Tooltip } from '@rdc-npm/rdc-ui-v4'
import { IconInfo, IconTrendsUp } from '@rdc-npm/rdc-ui-v4/illustrations'
import { css } from 'styled-system/css'
import { hstack, vstack } from 'styled-system/patterns'
import {
  abbreviateCount,
  daysSincePromotion,
  getEmailEngagement,
  overWindowPhrase,
  resolveTimeframe,
  type EmailEngagement as EmailEngagementData,
  type InsightsListing,
  type Timeframe,
  type TimeframeSelection,
} from './insightsSeries'
import { TimeframeFilter } from './InsightsTimeframeFilter'
import { bareButton } from './buttonReset'

const CARD_TITLE = 'Spotlight Email engagement'
const CARD_SUBTITLE =
  'Engagement with the email that is sent to targeted buyers with your Spotlight Listing.'
const CALLOUT_TITLE = 'Buyers are seeing your Spotlight listing in their inbox'

/** Not in Figma — the info icon has no open tooltip in the design. */
const EMAIL_TOOLTIP = {
  delivered: 'How many Spotlight emails reached a targeted buyer’s inbox.',
  opened: 'How many of those delivered emails a buyer opened.',
  openRate: 'The share of delivered emails that were opened — opened divided by delivered.',
} as const

interface EmailMetric {
  key: keyof typeof EMAIL_TOOLTIP
  label: string
  display: string
  spoken: string
}

function buildMetrics(email: EmailEngagementData, timeframe: number): EmailMetric[] {
  const windowPhrase = overWindowPhrase(timeframe)
  return [
    {
      key: 'delivered',
      label: 'Delivered',
      display: abbreviateCount(email.delivered),
      spoken: `${email.delivered.toLocaleString('en-US')} emails delivered ${windowPhrase}.`,
    },
    {
      key: 'opened',
      label: 'Opened',
      display: abbreviateCount(email.opened),
      spoken: `${email.opened.toLocaleString('en-US')} emails opened ${windowPhrase}.`,
    },
    {
      key: 'openRate',
      label: 'Open rate',
      display: `${email.openRatePercent}%`,
      spoken: `${email.openRatePercent} percent open rate ${windowPhrase}.`,
    },
  ]
}

function EmailMetricItem({ metric }: { metric: EmailMetric }) {
  return (
    <div className={vstack({ alignItems: 'flex-start', gap: '200' })}>
      <dt className={hstack({ gap: '100', alignItems: 'center' })}>
        <span className={css({ textStyle: 'bodyMd', fontWeight: 'medium', color: 'text.base' })}>
          {metric.label}
        </span>
        <Tooltip body={EMAIL_TOOLTIP[metric.key]} placement="top">
          <button
            type="button"
            aria-label={`About ${metric.label}`}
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

      <dd className={css({ m: '0' })}>
        <span aria-hidden="true" className={css({ textStyle: 'headingLg', color: 'text.base' })}>
          {metric.display}
        </span>
        <span className={css({ srOnly: true })}>{metric.spoken}</span>
      </dd>
    </div>
  )
}

export interface EmailEngagementProps {
  listing: InsightsListing
  defaultTimeframe?: Timeframe
}

export function EmailEngagement({ listing, defaultTimeframe = 7 }: EmailEngagementProps) {
  const [timeframe, setTimeframe] = useState<TimeframeSelection>(defaultTimeframe)
  const [timeframeOpen, setTimeframeOpen] = useState(false)

  // This card only ever renders for an actively promoted listing (guarded
  // below), so this is non-null whenever there's anything to show — but
  // computed the same way `ListingPerformance` does rather than assumed.
  const sincePromotedDays = daysSincePromotion(listing)
  const effectiveTimeframe = resolveTimeframe(timeframe, sincePromotedDays)
  const email = getEmailEngagement(listing, effectiveTimeframe)
  // Non-promoted: there's no campaign, so there's no card. Not an empty state —
  // an empty state would imply a campaign that happens to have no data.
  if (!email) return null

  const metrics = buildMetrics(email, effectiveTimeframe)

  return (
    <Card bordered spacing="600">
      <Card.Content>
        <div className={vstack({ alignItems: 'stretch', gap: '600' })}>
          <div className={hstack({ justifyContent: 'space-between', alignItems: 'flex-start', gap: '400' })}>
            <div className={vstack({ alignItems: 'flex-start', gap: '100' })}>
              <h2 className={css({ textStyle: 'headingMd', color: 'text.base' })}>{CARD_TITLE}</h2>
              <p className={css({ textStyle: 'bodySm', color: 'text.alternate' })}>{CARD_SUBTITLE}</p>
            </div>

            <TimeframeFilter
              value={timeframe}
              onChange={setTimeframe}
              open={timeframeOpen}
              onOpenChange={setTimeframeOpen}
              scopeLabel={CARD_TITLE}
              sincePromoted={sincePromotedDays !== null}
            />
          </div>

          <dl className={css({ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '600', m: '0' })}>
            {metrics.map(metric => (
              <EmailMetricItem key={metric.key} metric={metric} />
            ))}
          </dl>

          <InlineMessage styleType="neutral" customIcon={<IconTrendsUp size={2.5} />} title={CALLOUT_TITLE}>
            <span className={css({ textStyle: 'bodyMd', color: 'text.base' })}>
              Your listing is reaching ~{email.dailyReach.toLocaleString('en-US')} buyers daily via
              email.
            </span>
          </InlineMessage>
        </div>
      </Card.Content>
    </Card>
  )
}
