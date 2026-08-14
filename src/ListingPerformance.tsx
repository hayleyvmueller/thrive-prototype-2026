// ─── Listing performance (Insights tab) ────────────────────────────────────────
// Ported from spotlight-listings-for-teams/src/ListingPerformance.tsx — the card
// from Figma node 7430-96397 ("Updated Experience Based on Data Constraints"),
// section screenshots `10b-body.png` / `10c-lower.png` / `12b-body.png`: a
// header with a timeframe filter, four metric tiles, the engagement chart, and a
// contextual callout.
//
// Two pieces of state, both owned here rather than lower down:
//   • `timeframe` — the header owns the control, but the tiles, the chart, and
//     the callout copy all read it. Pushing it into any one of them would let
//     the other two drift out of the window the header claims to be showing.
//   • `metric` — the ContentSwitch lives in the chart, but the callout is keyed
//     to the metric the chart is currently plotting.
//
// Everything numeric comes from insightsSeries.ts via the src/insightsAdapter.ts
// bridge from this project's own ListingRow — see that adapter for how it
// reconciles with the Listings table.
//
// Sold variant — Figma node 7570:50970. A sold listing gets a blue "we've
// stopped collecting new data" banner above the card instead of the yellow
// underperformance callout (the two are mutually exclusive: nudging someone to
// promote a listing that already sold is advice they can't act on), and — when
// it was previously promoted — a fixed "Promotion window (Jul 8 - Jul 20,
// 2026)" label in place of the "Last N days" picker, since there's no "today"
// to count back from once a listing stops collecting data.

import { useEffect, useState } from 'react'
import { Card, FilterDropdown, InlineMessage, ListBox, useListNavigation } from '@rdc-npm/rdc-ui-v4'
import { IconChevronDown } from '@rdc-npm/rdc-ui-v4/illustrations'
import { css } from 'styled-system/css'
import { hstack, vstack } from 'styled-system/patterns'
import {
  daysSincePromotion,
  exactWindowSpan,
  formatForSaleWindowLabel,
  formatPromotionWindowLabel,
  getMetricSummaries,
  isUnderperforming,
  promotionWindowFor,
  resolveTimeframe,
  timeframeCovering,
  type InsightsListing,
  type MetricKey,
  type PromotionWindow,
  type Timeframe,
  type TimeframeSelection,
} from './insightsSeries'
import { EngagementChart } from './InsightsEngagementChart'
import { MetricTiles } from './InsightsMetricTiles'
import { UnderperformanceCallout } from './InsightsCallout'
import { TimeframeFilter } from './InsightsTimeframeFilter'

const SOLD_BANNER_COPY =
  "Since this listing is no longer on the market, we've stopped collecting new data."

/** Above the card, per Figma — it describes the whole card's data, not one metric. */
function SoldDataBanner() {
  return <InlineMessage styleType="info">{SOLD_BANNER_COPY}</InlineMessage>
}

/**
 * The non-interactive stand-in for the timeframe picker on a sold,
 * previously-promoted listing that has no "For sale window" data to offer a
 * second option against. Styled like the real dropdown trigger it replaces so
 * the header keeps its shape, but `disabled` — a menu with a single option
 * would be a control that never does anything.
 */
function PromotionWindowLabel({ label }: { label: string }) {
  return (
    <span
      aria-disabled="true"
      className={hstack({
        gap: '200',
        alignItems: 'center',
        textStyle: 'bodySm',
        fontWeight: 'medium',
        color: 'text.alternate',
        borderWidth: '100',
        borderStyle: 'solid',
        borderColor: 'border.base',
        borderRadius: '200',
        px: '400',
        py: '300',
        whiteSpace: 'nowrap',
      })}
    >
      {label}
      <IconChevronDown size={2} />
    </span>
  )
}

type SoldWindow = 'promotion' | 'forSale'

/**
 * A sold, previously-promoted listing's real choice of two fixed windows —
 * "Promotion window" (the campaign itself) or "For sale window" (the whole
 * time it was listed, usually longer). Not in Figma (`7570:50970` only shows
 * the single disabled "Promotion window" label `PromotionWindowLabel` above
 * still handles) — this is the designer's own follow-up ask, built as a real
 * 2-item version of the same dropdown shape `TimeframeFilter` uses, since
 * there's now something for a menu to actually choose between.
 */
function SoldWindowFilter({
  value,
  onChange,
  promotionLabel,
  forSaleLabel,
}: {
  value: SoldWindow
  onChange: (next: SoldWindow) => void
  promotionLabel: string
  forSaleLabel: string
}) {
  const [open, setOpen] = useState(false)
  const options: { key: SoldWindow; label: string }[] = [
    { key: 'promotion', label: promotionLabel },
    { key: 'forSale', label: forSaleLabel },
  ]

  const select = (next: SoldWindow) => {
    onChange(next)
    setOpen(false)
  }

  const { activeIndex, setActiveIndex, handleKeyDown, getItemProps, activeDescendantId, listId } =
    useListNavigation({
      itemCount: options.length,
      wrap: true,
      onSelect: index => select(options[index].key),
    })

  useEffect(() => {
    if (!open) {
      setActiveIndex(-1)
      return
    }
    const frame = requestAnimationFrame(() => {
      document.getElementById(listId)?.focus()
      setActiveIndex(Math.max(0, options.findIndex(o => o.key === value)))
    })
    return () => cancelAnimationFrame(frame)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, listId])

  const currentLabel = options.find(o => o.key === value)?.label ?? promotionLabel

  return (
    <FilterDropdown
      show={open}
      placement="bottom-end"
      onButtonClick={(_e, isVisible) => setOpen(!isVisible)}
      onOutsideClick={() => setOpen(false)}
    >
      <FilterDropdown.Toggle size="sm" aria-label={`Listing performance window: ${currentLabel}`}>
        {currentLabel}
      </FilterDropdown.Toggle>

      <FilterDropdown.Menu width={280}>
        <ListBox
          id={listId}
          tabIndex={-1}
          aria-label="Listing performance window"
          aria-activedescendant={activeDescendantId}
          onKeyDown={handleKeyDown}
          className={css({ _focusVisible: { outline: 'none' } })}
        >
          {options.map((option, index) => (
            <ListBox.SelectableItem
              key={option.key}
              {...getItemProps(index, { selected: option.key === value })}
              value={option.key}
              selected={option.key === value}
              active={activeIndex === index}
              onClick={() => select(option.key)}
              onMouseEnter={() => setActiveIndex(index)}
              className={css({ cursor: 'pointer' })}
            >
              {option.label}
            </ListBox.SelectableItem>
          ))}
        </ListBox>
      </FilterDropdown.Menu>
    </FilterDropdown>
  )
}

export interface ListingPerformanceProps {
  listing: InsightsListing
  defaultTimeframe?: Timeframe
  /** Opens the promotion flow. This project has none yet, so callers pass a
   * no-op — matching the header's own inert "Promote listing" button. */
  onPromote: (listing: InsightsListing) => void
}

export function ListingPerformance({ listing, defaultTimeframe = 7, onPromote }: ListingPerformanceProps) {
  const sold = !!listing.soldDateIso
  const promotionWindow = promotionWindowFor(listing)
  // "For sale window" — list date through sale date, usually longer than the
  // promotion itself. Only computable when the sold data carries a list date.
  const forSaleWindow: PromotionWindow | null =
    sold && listing.listedDateIso
      ? { startIso: listing.listedDateIso, endIso: listing.soldDateIso! }
      : null

  const [soldWindow, setSoldWindow] = useState<SoldWindow>('promotion')

  // A sold listing has no rolling "last N days" — the window is fixed at
  // whatever the selected fixed window (promotion or for-sale) actually
  // covers, so it can't be widened past data that was never collected.
  //
  // "Promotion window" uses the campaign's *exact* length (`exactWindowSpan`)
  // rather than the nearest 7/30/60 preset — the whole point of this option is
  // that the promotion start is the first date shown, and rounding up to a
  // preset would pad the window with days before the campaign even began.
  // "For sale window" keeps the rounded preset: it's the wider, secondary
  // option, and there's no equivalent "starts exactly here" expectation for it.
  const fixedTimeframe =
    sold && promotionWindow
      ? soldWindow === 'forSale' && forSaleWindow
        ? timeframeCovering(forSaleWindow, listing.soldDateIso!)
        : exactWindowSpan(promotionWindow, listing.soldDateIso!)
      : null

  // Only read when `fixedTimeframe` is null (the interactive `TimeframeFilter`
  // below is hidden otherwise), so it doesn't need seeding from `fixedTimeframe`
  // — which, as the promotion's exact day count, isn't always one of the three
  // selectable presets this state is typed to.
  const [timeframe, setTimeframe] = useState<TimeframeSelection>(defaultTimeframe)
  const [timeframeOpen, setTimeframeOpen] = useState(false)
  const [metric, setMetric] = useState<MetricKey>('searchAppearances')

  const sincePromotedDays = daysSincePromotion(listing)
  const effectiveTimeframe =
    fixedTimeframe ?? resolveTimeframe(timeframe, sincePromotedDays)
  const summaries = getMetricSummaries(listing, effectiveTimeframe)
  // Sold listings never get the underperformance nudge — see the file header
  // for why the sold banner and the callout are mutually exclusive.
  const showWarning = !sold && isUnderperforming(listing, metric, effectiveTimeframe)

  return (
    <div className={vstack({ alignItems: 'stretch', gap: '400' })}>
      {sold && <SoldDataBanner />}

      <Card bordered spacing="600">
        <Card.Content>
          <div className={vstack({ alignItems: 'stretch', gap: '600' })}>
            <div className={hstack({ justifyContent: 'space-between', alignItems: 'flex-start', gap: '400' })}>
              <div className={vstack({ alignItems: 'flex-start', gap: '100' })}>
                {/* h2: the h1 is the address, and the chart's heading is an h3. */}
                <h2 className={css({ textStyle: 'headingMd', color: 'text.base' })}>
                  Listing performance
                </h2>
                <p className={css({ textStyle: 'bodySm', color: 'text.alternate' })}>
                  Compared to similar non-promoted listings on Realtor.com
                </p>
              </div>

              {fixedTimeframe !== null && promotionWindow && forSaleWindow ? (
                <SoldWindowFilter
                  value={soldWindow}
                  onChange={setSoldWindow}
                  promotionLabel={formatPromotionWindowLabel(promotionWindow)}
                  forSaleLabel={formatForSaleWindowLabel(forSaleWindow.startIso, forSaleWindow.endIso!)}
                />
              ) : fixedTimeframe !== null && promotionWindow ? (
                <PromotionWindowLabel label={formatPromotionWindowLabel(promotionWindow)} />
              ) : (
                <TimeframeFilter
                  value={timeframe}
                  onChange={setTimeframe}
                  open={timeframeOpen}
                  onOpenChange={setTimeframeOpen}
                  scopeLabel="Listing performance"
                  sincePromoted={sincePromotedDays !== null}
                />
              )}
            </div>

            <MetricTiles summaries={summaries} timeframe={effectiveTimeframe} />

            <EngagementChart
              listing={listing}
              timeframe={effectiveTimeframe}
              metric={metric}
              onMetricChange={setMetric}
            />

            {showWarning && (
              <UnderperformanceCallout
                metric={metric}
                timeframe={effectiveTimeframe}
                onPromote={() => onPromote(listing)}
              />
            )}
          </div>
        </Card.Content>
      </Card>
    </div>
  )
}
