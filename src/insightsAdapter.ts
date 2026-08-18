// ─── Adapts a table row into an Insights listing ───────────────────────────────
// `insightsSeries.ts`'s engine takes an `InsightsListing`, not this project's own
// `ListingRow` (src/ListingsScreen.tsx) — this is the one place that bridges the
// two, so the Insights tab and the Listings table read the exact same
// `searchAppearances` / `views` / `trend` fields rather than two copies that
// could drift.

import { effectiveMetrics, type ListingRow } from './ListingsScreen'
import type { InsightsListing, InsightsPromotionStatus } from './insightsSeries'
import { promotedStartIsoFor } from './promotionStore'

/** This project's fixed "today" — see insightsSeries.ts's TODAY_ISO. */
const TODAY_ISO = '2026-08-07'

function isoDaysAgo(daysAgo: number): string {
  const [y, m, d] = TODAY_ISO.split('-').map(Number)
  const date = new Date(y, m - 1, d)
  date.setDate(date.getDate() - daysAgo)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(
    date.getDate(),
  ).padStart(2, '0')}`
}

function promotionStatusFor(row: ListingRow): InsightsPromotionStatus {
  switch (row.promotion.kind) {
    case 'promoted':
      return { kind: 'promoted', startIso: isoDaysAgo(row.promotion.daysAgo) }
    case 'promotedAddMedia':
      // The table has no explicit "days ago" for this variant; the row's own
      // list-date age is the closest available anchor for the promotion start.
      return { kind: 'promoted-no-media', startIso: isoDaysAgo(row.daysAgo) }
    case 'promote':
      return { kind: 'never-promoted' }
    case 'actionNeeded':
      return { kind: 'action-needed' }
    case 'unavailable':
      return { kind: 'unavailable' }
  }
}

const signed = (t: { percent: number; direction: 'up' | 'down' }): number =>
  t.direction === 'up' ? t.percent : -t.percent

/**
 * Builds the Insights engine's input from a table row. `searchAppearances` and
 * `views` each carry their own trend — the table's two columns are independent
 * metrics (a buyer has to click through from a search result to register a
 * view), so the tiles and chart must be able to disagree in direction.
 *
 * A row promoted this session (src/promotionStore.ts) always wins over the
 * seeded `row.promotion` — the seed is a static mock that can't know a promotion
 * just happened, and this is the one place the table, the detail page, and the
 * fast-forward control all read a row's promotion status from.
 */
export function toInsightsListing(row: ListingRow): InsightsListing {
  const sessionStartIso = promotedStartIsoFor(row.id)
  const metrics = effectiveMetrics(row)
  return {
    id: row.id,
    promotionStatus: sessionStartIso
      ? { kind: 'promoted', startIso: sessionStartIso }
      : promotionStatusFor(row),
    searchAppearances: metrics.searchAppearances,
    searchAppearancesTrend: signed(metrics.trend),
    views: metrics.views,
    viewsTrend: signed(metrics.viewsTrend),
  }
}

/** The shape `ListingDetail.soldInsights` (src/ListingDetailScreen.tsx) carries. */
export interface SoldInsightsInput {
  soldDateIso: string
  /** When the listing was first listed — powers the "For sale window" option
   * on a sold, previously-promoted listing's Insights tab. */
  listedDateIso: string
  searchAppearances: number
  searchAppearancesTrend: number
  views: number
  viewsTrend: number
  promotion: { kind: 'never' } | { kind: 'promoted'; startIso: string; endIso: string }
}

/**
 * Builds the Insights engine's input for a sold listing. Takes the plain
 * `soldInsights` data directly rather than looking a row up itself, so this
 * file doesn't need to import from ListingDetailScreen.tsx — which already
 * imports from here, and a cycle back would break that.
 */
export function toInsightsListingFromSold(id: string, sold: SoldInsightsInput): InsightsListing {
  return {
    id,
    promotionStatus:
      sold.promotion.kind === 'promoted'
        ? { kind: 'sold-promoted', startIso: sold.promotion.startIso, endIso: sold.promotion.endIso }
        : { kind: 'sold-never-promoted' },
    searchAppearances: sold.searchAppearances,
    searchAppearancesTrend: sold.searchAppearancesTrend,
    views: sold.views,
    viewsTrend: sold.viewsTrend,
    soldDateIso: sold.soldDateIso,
    listedDateIso: sold.listedDateIso,
  }
}
