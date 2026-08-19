import React, { useState, useRef, useEffect } from 'react'
import {
  Button,
  Link,
  Card,
  Table,
  Tag,
  StatusBadge,
  ContentSwitch,
  FilterDropdown,
  FilterButton,
  Autocomplete,
  AutocompleteMultiselect,
  Tooltip,
  Checkbox,
  InputAddon,
  Modal,
  Picker,
  PickerGroup,
  Toggle,
} from '@rdc-npm/rdc-ui-v4'
import {
  IconZap,
  IconHome,
  IconMagnifyingGlass,
  IconFilter,
  IconSortDownSm,
  IconSortSm,
  IconInfoSm,
  IconTrendsUp,
  IconTrendsDown,
  IconCheck,
} from '@rdc-npm/rdc-ui-v4/illustrations'
import { css } from 'styled-system/css'
import { hstack, vstack } from 'styled-system/patterns'
import { getCompleteness, hasPhotos } from './ListingDetailScreen'
import { getPropertyImage } from './propertyImages'
import {
  availablePromotions,
  promoteRow,
  promotedStartIsoFor,
  promotionsAvailableLabel,
  usePromotionStore,
} from './promotionStore'
import { useSinglePromote } from './useSinglePromote'
import { PromotionToast } from './PromotionToast'
import { daysBetween, getClockOffsetDays, promotionLiftMultiplier, today } from './insightsSeries'

// ─── Data ─────────────────────────────────────────────────────────────────────
// Mock listings data — order and values mirror the Figma "Listings_ForSale" table
// (node 6408:58198), row 1-10 per FIGMA_SPEC.md. Row 10 reuses row 3's data since
// the source file only captured 9 distinct rows.

type PromotionStatus =
  | { kind: 'actionNeeded' }
  | { kind: 'promote' }
  | { kind: 'promoted'; daysAgo: number }
  | { kind: 'unavailable' }
  | { kind: 'promotedAddMedia' }

export type Trend = { percent: number; direction: 'up' | 'down' }

export interface ListingRow {
  id: string
  addressLine1: string
  cityStateZip: string
  price: string
  agent: string
  /** How many days ago this was listed, as of the engine's fixed seed anchor
   * — display it via `formatRealDate`/`liveDaysAgo`, never directly: a bare
   * "N days ago" strands the actual calendar date at whatever it was when
   * this was written, and a bare date goes stale the next real day. */
  daysAgo: number
  promotion: PromotionStatus
  searchAppearances: number
  views: number
  /** Trend for the Search appearances column. */
  trend: Trend
  /**
   * Trend for the Views column. Independent of `trend` — views is a fraction of
   * search appearances (a buyer has to click through), so its own trend can move
   * differently even in the same window.
   */
  viewsTrend: Trend
  /** Off-market listings show "--" instead of a completeness badge. */
  showsCompleteness: boolean
}

export const ROWS: ListingRow[] = [
  {
    id: 'row-1',
    addressLine1: '456 Maple Drive',
    cityStateZip: 'Dallas, TX 75201',
    price: '$2,450,000',
    agent: 'Angelica Garza',
    daysAgo: 3,
    promotion: { kind: 'actionNeeded' },
    // Not promoted — kept well below the promoted tier (row-5/row-8/row-9).
    searchAppearances: 480,
    views: 150,
    trend: { percent: 6, direction: 'up' },
    viewsTrend: { percent: 4, direction: 'up' },
    showsCompleteness: true,
  },
  {
    id: 'row-2',
    addressLine1: '5678 Broadway Ln',
    cityStateZip: 'Austin, TX 78730',
    price: '$1,200,000',
    agent: 'Sophia Wang',
    daysAgo: 6,
    promotion: { kind: 'actionNeeded' },
    // Not promoted — kept well below the promoted tier.
    searchAppearances: 340,
    views: 95,
    trend: { percent: 18, direction: 'down' },
    viewsTrend: { percent: 26, direction: 'down' },
    showsCompleteness: true,
  },
  {
    id: 'row-3',
    addressLine1: '12345 Sunnyhill Way',
    cityStateZip: 'Austin, TX 78730',
    price: '$1,595,000',
    agent: 'William LaClare',
    daysAgo: 8,
    promotion: { kind: 'promote' },
    // Not promoted — kept well below the promoted tier (row-5/row-8/row-9) so
    // the table itself makes the case for promoting.
    searchAppearances: 260,
    views: 85,
    trend: { percent: 3, direction: 'up' },
    viewsTrend: { percent: 2, direction: 'up' },
    showsCompleteness: true,
  },
  {
    id: 'row-4',
    addressLine1: '456 Oak Avenue',
    cityStateZip: 'Austin, TX 78730',
    price: '$1,595,000',
    agent: 'Jose Carlos Z.',
    daysAgo: 8,
    promotion: { kind: 'actionNeeded' },
    // Not promoted — kept well below the promoted tier.
    searchAppearances: 190,
    views: 70,
    trend: { percent: 4, direction: 'up' },
    viewsTrend: { percent: 3, direction: 'up' },
    showsCompleteness: true,
  },
  {
    id: 'row-5',
    addressLine1: '1001 Northwest Way',
    cityStateZip: 'Austin, TX 78730',
    price: '$780,000',
    agent: 'Mary MacGregor',
    daysAgo: 17,
    promotion: { kind: 'promoted', daysAgo: 4 },
    // Actively promoted — the whole point of the promoted tier is that it
    // outperforms every non-promoted row (see row-3/row-6/row-7/row-10).
    searchAppearances: 2450,
    views: 1120,
    trend: { percent: 52, direction: 'up' },
    viewsTrend: { percent: 58, direction: 'up' },
    showsCompleteness: true,
  },
  {
    id: 'row-6',
    addressLine1: '98765 Sawtelle Blvd',
    cityStateZip: 'Austin, TX 78730',
    price: '$1,595,000',
    agent: 'Beverly Smith',
    daysAgo: 17,
    promotion: { kind: 'unavailable' },
    // Not promoted (and can't be) — kept well below the promoted tier.
    searchAppearances: 270,
    views: 95,
    trend: { percent: 2, direction: 'up' },
    viewsTrend: { percent: 12, direction: 'down' },
    showsCompleteness: false,
  },
  {
    id: 'row-7',
    addressLine1: '1234 Mockingbird Ln',
    cityStateZip: 'Austin, TX 78730',
    price: '$1,595,000',
    agent: 'Bobby Martinez',
    daysAgo: 19,
    promotion: { kind: 'actionNeeded' },
    // Not promoted — kept well below the promoted tier.
    searchAppearances: 210,
    views: 60,
    trend: { percent: 13, direction: 'down' },
    viewsTrend: { percent: 17, direction: 'down' },
    showsCompleteness: true,
  },
  {
    id: 'row-8',
    addressLine1: '5678 Elm Street',
    cityStateZip: 'Austin, TX 78730',
    price: '$1,595,000',
    agent: 'Sophia Wang',
    daysAgo: 27,
    promotion: { kind: 'promoted', daysAgo: 8 },
    // Actively promoted — see row-5's note.
    searchAppearances: 3600,
    views: 1540,
    trend: { percent: 55, direction: 'up' },
    viewsTrend: { percent: 68, direction: 'up' },
    showsCompleteness: true,
  },
  {
    id: 'row-9',
    addressLine1: '123 Maple Avenue',
    cityStateZip: 'Austin, TX 78730',
    price: '$1,595,000',
    agent: 'William LaClare',
    daysAgo: 27,
    promotion: { kind: 'promotedAddMedia' },
    searchAppearances: 8042,
    views: 2914,
    trend: { percent: 22, direction: 'up' },
    viewsTrend: { percent: 47, direction: 'up' },
    showsCompleteness: true,
  },
  // Row 10 — padding row. The Figma file only captured 9 distinct rows, and
  // this one originally reused row 3's address verbatim per FIGMA_SPEC.md's
  // note — two "active" listings at the same address in the same table read
  // as a data bug, so it now has its own address instead.
  {
    id: 'row-10',
    addressLine1: '789 Cedar Ridge Court',
    cityStateZip: 'Austin, TX 78731',
    price: '$1,650,000',
    agent: 'William LaClare',
    daysAgo: 8,
    promotion: { kind: 'promote' },
    // Not promoted — kept well below the promoted tier.
    searchAppearances: 150,
    views: 55,
    trend: { percent: 1, direction: 'up' },
    viewsTrend: { percent: 1, direction: 'up' },
    showsCompleteness: true,
  },
]

const PROMOTION_STATUS_OPTIONS = [
  { text: 'Actively promoted', value: 'actively-promoted' },
  { text: 'Action needed', value: 'action-needed' },
  { text: 'Eligible for promotion', value: 'eligible-for-promotion' },
  { text: 'Unavailable', value: 'unavailable' },
]

// Maps each row's promotion state to the corresponding filter option value.
function promotionFilterValue(promotion: PromotionStatus): string {
  switch (promotion.kind) {
    case 'actionNeeded':
      return 'action-needed'
    case 'promote':
      return 'eligible-for-promotion'
    case 'promoted':
    case 'promotedAddMedia':
      return 'actively-promoted'
    case 'unavailable':
      return 'unavailable'
  }
}

// "Action needed" means the listing is missing too much information to promote,
// so it only applies below 75% completeness. At or above that, the listing is
// eligible and shows the Promote link instead. Derived from the completeness
// data rather than hardcoded per row, so the two columns can't disagree.
const ACTION_NEEDED_BELOW = 75

export function effectivePromotion(row: ListingRow): PromotionStatus {
  // Overrides everything else once the row has actually been promoted this
  // session — the seeded `row.promotion` is a static mock and can't know that.
  // `daysAgo` is live too, so fast-forwarding moves this alongside the
  // Insights chart it's derived from the same clock as.
  const sessionStartIso = promotedStartIsoFor(row.id)
  if (sessionStartIso) {
    return { kind: 'promoted', daysAgo: daysBetween(sessionStartIso, today()) }
  }
  // A seeded (not session-) promotion's "N days ago" is just as static as the
  // list date's — same fix, same reason: it was authored relative to the
  // engine's original anchor day, so it needs the same live clock offset or
  // fast-forwarding leaves it stuck while the Insights chart it's supposed to
  // agree with keeps moving.
  if (row.promotion.kind === 'promoted') {
    return { kind: 'promoted', daysAgo: liveDaysAgo(row.promotion.daysAgo) }
  }
  // Off-market listings have no completeness score to threshold against.
  if (!row.showsCompleteness) return row.promotion
  // The threshold decides `actionNeeded` vs `promote` in *both* directions — a
  // row seeded either way is re-derived from its completeness, so a listing
  // below the bar can never offer a Promote link (and one at or above it can
  // never be stuck on "Action needed"). This is also what gates the bulk
  // Promote listings pool, which filters on `kind === 'promote'`.
  if (row.promotion.kind !== 'actionNeeded' && row.promotion.kind !== 'promote') {
    return row.promotion
  }
  return getCompleteness(row.id).percent < ACTION_NEEDED_BELOW
    ? { kind: 'actionNeeded' }
    : { kind: 'promote' }
}

/**
 * A seeded "N days ago" made live against the fast-forward clock — every row
 * was authored relative to the engine's original anchor day, so once that
 * clock moves, a static number would silently fall out of sync with "today"
 * while the Insights tab (which reads `today()` directly) moves correctly.
 */
export function liveDaysAgo(seededDaysAgo: number): number {
  return seededDaysAgo + getClockOffsetDays()
}

/**
 * "N days ago" as an actual calendar date — the real one, from the browser's
 * own clock, not the Insights engine's fictional anchor day. A listing dated
 * "3 days ago" should read as 3 real days before whatever today really is
 * when someone's looking at the prototype, and read as 4 days ago (with the
 * date moved accordingly) if they come back tomorrow — a hardcoded date
 * string can't do that, it just goes stale.
 *
 * Takes the *live* days-ago (already through `liveDaysAgo`), not the raw
 * seed, so fast-forwarding also pushes the displayed date back further —
 * consistent with every other "N days ago" in the app moving with the clock.
 */
export function formatRealDate(liveDaysAgoValue: number): string {
  const d = new Date()
  d.setDate(d.getDate() - liveDaysAgoValue)
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  const dd = String(d.getDate()).padStart(2, '0')
  const yy = String(d.getFullYear()).slice(-2)
  return `${mm}/${dd}/${yy}`
}

/**
 * A listing under the 75% completeness bar (or with no score at all) has no
 * business showing green, growing performance numbers — it hasn't done the
 * things that drive that performance. Exported so src/ListingDetailScreen.tsx
 * can apply the identical rule to the Insights tab's numbers without this file
 * and that one ending up with two rules that can quietly drift apart.
 */
export function belowCompletenessBar(row: ListingRow): boolean {
  if (!row.showsCompleteness) return true
  return getCompleteness(row.id).percent < ACTION_NEEDED_BELOW
}

/** Flips a trend to red (down) while keeping its authored magnitude — used
 * once a row is under the completeness bar and shouldn't show green. */
function forceDown(trend: Trend): Trend {
  return { percent: Math.abs(trend.percent), direction: 'down' }
}

/**
 * Search appearances and Views for a row, live once it's been promoted this
 * session — the fast-forward control's whole point is to show these two
 * columns climbing. Applies `promotionLiftMultiplier` (insightsSeries.ts) —
 * the same curve that drives the Insights chart's post-promotion step up —
 * directly to the table's seeded totals, rather than asking the Insights
 * engine for a 7-day figure: that figure is pinned to exactly the seed by
 * design, precisely so an *un-promoted* row's table total can't drift from
 * its own chart. A promoted row needs the opposite guarantee — a total that
 * visibly moves — so it's computed here instead.
 *
 * Exported so src/insightsAdapter.ts's `toInsightsListing` can feed the
 * Insights tab's tiles and chart total the same lifted numbers, rather than
 * the raw seed — otherwise a session-promoted, fast-forwarded row shows a
 * climbing total on the table but the original, flat number on its own
 * detail page.
 */
export function effectiveMetrics(row: ListingRow): { searchAppearances: number; trend: Trend; views: number; viewsTrend: Trend } {
  const startIso = promotedStartIsoFor(row.id)
  const promotedKind = effectivePromotion(row).kind
  // Seed-promoted rows (row-5/row-8/row-9) have no `startIso` either — they
  // were never promoted *this session* — but they're still actively
  // promoted, so the completeness rule below must not catch them: an already
  // successful campaign shouldn't retroactively look like it's failing.
  const isActivelyPromoted = promotedKind === 'promoted' || promotedKind === 'promotedAddMedia'

  if (!isActivelyPromoted && belowCompletenessBar(row)) {
    return {
      searchAppearances: row.searchAppearances,
      trend: forceDown(row.trend),
      views: row.views,
      viewsTrend: forceDown(row.viewsTrend),
    }
  }

  if (!startIso) {
    return { searchAppearances: row.searchAppearances, trend: row.trend, views: row.views, viewsTrend: row.viewsTrend }
  }
  const mult = promotionLiftMultiplier(daysBetween(startIso, today()))
  const liftSigned = Math.round((mult - 1) * 100)

  const lift = (metricTrend: Trend): Trend => {
    const signed = (metricTrend.direction === 'up' ? metricTrend.percent : -metricTrend.percent) + liftSigned
    return { percent: Math.abs(signed), direction: signed >= 0 ? 'up' : 'down' }
  }

  return {
    searchAppearances: Math.round(row.searchAppearances * mult),
    trend: lift(row.trend),
    views: Math.round(row.views * mult),
    viewsTrend: lift(row.viewsTrend),
  }
}

const SEARCH_ITEMS = ROWS.map(r => `${r.addressLine1}, ${r.cityStateZip}`)

// ─── Sold tab data ────────────────────────────────────────────────────────────
// The "Sold" tab shows a simpler table (Property, Agent, Sold date, Promotion
// status only — no Completeness/Search appearances/Views) with its own
// "Promotion status" filter vocabulary: a sold listing was either previously
// promoted at some point or never promoted at all.

export type SoldPromotion =
  | { kind: 'never' }
  | { kind: 'promoted'; days: number; rangeText: string }

export interface SoldRow {
  id: string
  addressLine1: string
  cityStateZip: string
  price: string
  agent: string
  /** See `ListingRow.daysAgo` — same reasoning: display via
   * `formatRealDate`/`liveDaysAgo`, not as a bare stored date. */
  dateStatus: 'sold' | 'off-market'
  daysAgo: number
  promotion: SoldPromotion
}

// These used to reuse row-1..row-5's addresses verbatim (as if each one sold
// later) — but showing the same address as both an active For-sale listing
// and a Sold one in the same table reads as a data bug, not a story. Each
// sold row now has its own address, unique across both tabs.
const SOLD_ROWS: SoldRow[] = [
  {
    id: 'sold-1',
    addressLine1: '212 Willowbend Drive',
    cityStateZip: 'Dallas, TX 75201',
    price: '$2,450,000',
    agent: 'Angelica Garza',
    dateStatus: 'sold',
    daysAgo: 3,
    promotion: { kind: 'promoted', days: 41, rangeText: 'Feb 20 - Apr 2' },
  },
  {
    id: 'sold-2',
    addressLine1: '845 Riverside Terrace',
    cityStateZip: 'Austin, TX 78730',
    price: '$1,200,000',
    agent: 'Sophia Wang',
    dateStatus: 'sold',
    daysAgo: 17,
    promotion: { kind: 'never' },
  },
  {
    id: 'sold-3',
    addressLine1: '310 Meadowlark Lane',
    cityStateZip: 'Austin, TX 78730',
    price: '$1,595,000',
    agent: 'William LaClare',
    dateStatus: 'sold',
    daysAgo: 17,
    promotion: { kind: 'promoted', days: 22, rangeText: 'Feb 11 - Mar 5' },
  },
  {
    id: 'sold-4',
    addressLine1: '1502 Copperfield Circle',
    cityStateZip: 'Austin, TX 78730',
    price: '$1,595,000',
    agent: 'Jose Carlos Z.',
    dateStatus: 'off-market',
    daysAgo: 19,
    promotion: { kind: 'never' },
  },
  {
    id: 'sold-5',
    addressLine1: '67 Hawthorne Place',
    cityStateZip: 'Austin, TX 78730',
    price: '$780,000',
    agent: 'Mary MacGregor',
    dateStatus: 'sold',
    daysAgo: 27,
    promotion: { kind: 'never' },
  },
]

const SOLD_PROMOTION_STATUS_OPTIONS = [
  { text: 'Never promoted', value: 'never-promoted' },
  { text: 'Previously promoted', value: 'previously-promoted' },
]

function soldPromotionFilterValue(promotion: SoldPromotion): string {
  return promotion.kind === 'never' ? 'never-promoted' : 'previously-promoted'
}

const SOLD_SEARCH_ITEMS = SOLD_ROWS.map(r => `${r.addressLine1}, ${r.cityStateZip}`)

// The Sold tab only has 4 columns against the For sale tab's 7, so matching
// each column's width 1:1 would leave the table hundreds of pixels narrower
// than the card around it. These widths are widened instead of reused, so the
// Sold table's overall width lines up with the For sale table's rather than
// visibly shrinking when the tab is switched.
const SOLD_COL_WIDTHS = {
  property: '420px',
  agent: '255px',
  soldDate: '255px',
  promotion: '295px',
}

// Column widths are exact Figma frame measurements (node 6408:58198's Table
// columns) — no matching spacing token exists for these column widths.
const COL_WIDTHS = {
  property: '275px',
  agent: '143px',
  listDate: '143px',
  promotion: '162px',
  completeness: '150px',
  searchAppearances: '162px',
  views: '162px',
}

// The Table component's `stickyColumn="start"` draws the sticky-column divider
// unconditionally via a `::after` pseudo-element. Suppress it until the table
// actually scrolls (see the `data-scrolled` toggle in ListingsScreen).
const stickyDividerGateStyles = css({
  '&:not([data-scrolled="true"]) > thead > tr > *:first-child::after': {
    borderLeftColor: 'transparent !important',
    backgroundImage: 'none !important',
  },
  '&:not([data-scrolled="true"]) > tbody > tr > *:first-child::after': {
    borderLeftColor: 'transparent !important',
    backgroundImage: 'none !important',
  },
})

// ─── Small building blocks ───────────────────────────────────────────────────

function ResultsCounter({ count = 246 }: { count?: number }) {
  return (
    <div className={vstack({ alignItems: 'flex-start', gap: '100' })}>
      <p className={css({ textStyle: 'bodySm', fontWeight: 'medium', color: 'text.base' })}>
        {count} total listings
      </p>
      <p className={css({ textStyle: 'caption', color: 'text.alternate' })}>
        Data provided by MLS
      </p>
    </div>
  )
}

function SortableHeaderLabel({
  label,
  Icon,
  onClick,
}: {
  label: string
  Icon: React.ComponentType<{ size?: number }>
  onClick?: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={hstack({
        gap: '100',
        alignItems: 'center',
        bg: 'transparent',
        border: 'none',
        p: '0',
        font: 'inherit',
        color: 'inherit',
        cursor: 'pointer',
        whiteSpace: 'nowrap',
      })}
    >
      <span>{label}</span>
      <Icon size={2} />
    </button>
  )
}

function InfoTooltipIcon({ header, body }: { header?: string; body: string }) {
  return (
    <Tooltip header={header} body={body}>
      <button
        type="button"
        aria-label="More information"
        className={css({
          bg: 'transparent',
          border: 'none',
          p: '0',
          display: 'inline-flex',
          alignItems: 'center',
          color: 'text.alternate',
          cursor: 'pointer',
        })}
      >
        <IconInfoSm size={2} />
      </button>
    </Tooltip>
  )
}

// 56px square, 12px radius — Figma node I6408:58257;3658:17104. The photo is
// decorative: the address link beside it already names the listing, so an empty
// alt keeps screen readers from reading the address twice.
export function Thumbnail({ rowId }: { rowId: string }) {
  const src = hasPhotos(rowId) ? getPropertyImage(rowId) : undefined

  if (!src) {
    // No photo on file — a neutral house glyph stands in.
    return (
      <div
        className={css({
          w: '56px',
          h: '56px',
          flexShrink: '0',
          // Figma specifies 12px; Haven's radii scale only offers 4/8/16px.
        borderRadius: '[12px]',
          bg: 'bg.alternate',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: 'text.alternate',
        })}
        aria-hidden="true"
      >
        <IconHome size={3} />
      </div>
    )
  }

  return (
    <img
      src={src}
      alt=""
      className={css({
        w: '56px',
        h: '56px',
        flexShrink: '0',
        // Figma specifies 12px; Haven's radii scale only offers 4/8/16px.
        borderRadius: '[12px]',
        objectFit: 'cover',
        bg: 'bg.alternate',
      })}
    />
  )
}

function PropertyCell({ row, onSelect }: { row: ListingRow; onSelect?: () => void }) {
  return (
    <div className={hstack({ gap: '400', alignItems: 'flex-start' })}>
      <Thumbnail rowId={row.id} />
      <div className={vstack({ alignItems: 'flex-start', gap: '100' })}>
        <Link
          href="#"
          size="inline"
          underline="default"
          onClick={(event: React.MouseEvent) => {
            event.preventDefault()
            onSelect?.()
          }}
          className={css({ textStyle: 'bodySm', fontWeight: 'medium', color: 'text.base' })}
        >
          {row.addressLine1}
          <br />
          {row.cityStateZip}
        </Link>
        <p className={css({ textStyle: 'bodySm', color: 'text.alternate' })}>{row.price}</p>
      </div>
    </div>
  )
}

function PromotionStatusCell({ row, onPromote }: { row: ListingRow; onPromote: (row: ListingRow) => void }) {
  const promotion = effectivePromotion(row)
  switch (promotion.kind) {
    case 'actionNeeded':
      return (
        <div className={hstack({ gap: '100', alignItems: 'center' })}>
          <span className={css({ textStyle: 'bodySm', color: 'text.alternate' })}>
            Action needed
          </span>
          <InfoTooltipIcon
            header="Completeness too low"
            body="This listing is unavailable to promote because the completeness is below 75%."
          />
        </div>
      )
    case 'promote':
      return (
        <div className={vstack({ alignItems: 'flex-start', gap: '100' })}>
          <Link
            href="#"
            size="inline"
            onClick={(event: React.MouseEvent) => {
              event.preventDefault()
              onPromote(row)
            }}
            // Same Spotlight lightning bolt the "Promote listings" button and the
            // Insights callout use, so the promote affordance reads the same
            // everywhere it appears.
            startIcon={<IconZap size={2} />}
            className={css({ textStyle: 'bodySm', fontWeight: 'medium' })}
          >
            Promote
          </Link>
          <span className={css({ textStyle: 'caption', color: 'text.alternate' })}>never promoted</span>
        </div>
      )
    case 'promoted':
      return (
        <div className={vstack({ alignItems: 'flex-start', gap: '100' })}>
          <span className={css({ textStyle: 'bodySm', fontWeight: 'bold', color: 'text.base' })}>
            Promoted
          </span>
          <span className={css({ textStyle: 'caption', color: 'text.alternate' })}>
            {promotion.daysAgo === 0 ? 'Today' : `${promotion.daysAgo} days ago`}
          </span>
        </div>
      )
    case 'unavailable':
      return (
        <div className={hstack({ gap: '100', alignItems: 'center' })}>
          <span className={css({ textStyle: 'bodySm', color: 'text.alternate' })}>Unavailable</span>
          <InfoTooltipIcon
            header="Property not in active status"
            body="You can't promote this listing because it is no longer for sale, pending, or contingent."
          />
        </div>
      )
    case 'promotedAddMedia': {
      // No explicit "days ago" is seeded for this variant — the row's own
      // list-date age is the same anchor `insightsAdapter.ts` uses as this
      // listing's promotion start, so the table and the Insights tab agree.
      const daysAgo = liveDaysAgo(row.daysAgo)
      return (
        <div className={vstack({ alignItems: 'flex-start', gap: '100' })}>
          <span className={css({ textStyle: 'bodySm', fontWeight: 'bold', color: 'text.base' })}>
            Promoted
          </span>
          <span className={css({ textStyle: 'caption', color: 'text.alternate' })}>
            {daysAgo === 0 ? 'Today' : `${daysAgo} days ago`}
          </span>
        </div>
      )
    }
  }
}

export function MetricCell({ value, trend }: { value: number; trend: Trend }) {
  const isUp = trend.direction === 'up'
  return (
    <div className={vstack({ alignItems: 'flex-start', gap: '200' })}>
      <span className={css({ textStyle: 'bodySm', fontWeight: 'bold', color: 'text.base' })}>
        {value}
      </span>
      <Tag
        dataColor={isUp ? 'greenSubtle' : 'redSubtle'}
        startIcon={isUp ? <IconTrendsUp size={2} /> : <IconTrendsDown size={2} />}
        className={css({ whiteSpace: 'nowrap', flexShrink: '0' })}
      >
        {trend.percent}% vs similar
      </Tag>
    </div>
  )
}

export function CompletenessCell({ row }: { row: ListingRow }) {
  if (!row.showsCompleteness) {
    return <span className={css({ textStyle: 'bodySm', color: 'text.alternate' })}>--</span>
  }
  // Derived from the detail page's item data so the two screens always agree.
  const { percent, status } = getCompleteness(row.id)
  const colorMap = { success: 'green', warning: 'yellow', error: 'red' } as const
  return (
    <StatusBadge dataColor={colorMap[status]} size="sm">
      {percent}% complete
    </StatusBadge>
  )
}

function SoldPromotionStatusCell({ promotion }: { promotion: SoldPromotion }) {
  if (promotion.kind === 'never') {
    return <span className={css({ textStyle: 'bodySm', color: 'text.alternate' })}>Never promoted</span>
  }
  return (
    <div className={vstack({ alignItems: 'flex-start', gap: '100' })}>
      <span className={css({ textStyle: 'bodySm', fontWeight: 'medium', color: 'text.base' })}>
        Promoted for {promotion.days} days
      </span>
      <span className={css({ textStyle: 'caption', color: 'text.alternate' })}>{promotion.rangeText}</span>
    </div>
  )
}

// ─── Filter controls ──────────────────────────────────────────────────────────
// Figma composes the "Promotion status" control as a SelectDropdown whose
// toggle is itself a FilterButton (icon + current label + chevron, 36px tall) —
// the same compact pill as the "Filters" button beside it, not a labeled input.
// The toggle's own label stays the static "Promotion status" regardless of
// selection. The menu (node 6561:55850) is a multi-select checklist — more than
// one status can be checked at once, each showing a leading checkmark + a
// highlighted row, and the menu stays open across clicks so multiple picks work.

// Custom header used in place of `FilterDropdown.Header` — same title + Done
// button, just built locally alongside the row-level Reset link (see
// ListingsScreen) so both dropdowns share one consistent header shape.
function FilterMenuHeader({ title, onDone }: { title: string; onDone: () => void }) {
  return (
    <div className={hstack({ justifyContent: 'space-between', alignItems: 'center', gap: '300', mb: '300' })}>
      <span className={css({ textStyle: 'bodyMd', fontWeight: 'bold', color: 'text.base' })}>{title}</span>
      <Button onClick={onDone} size="inline" styleType="Ghost" className={css({ textStyle: 'bodySm', flexShrink: '0' })}>
        Done
      </Button>
    </div>
  )
}

function PromotionStatusFilter({
  values,
  onChange,
  options = PROMOTION_STATUS_OPTIONS,
}: {
  values: string[]
  onChange: (values: string[]) => void
  options?: { text: string; value: string }[]
}) {
  const [show, setShow] = useState(false)

  const toggleValue = (optionValue: string) =>
    onChange(
      values.includes(optionValue) ? values.filter(v => v !== optionValue) : [...values, optionValue]
    )

  return (
    <FilterDropdown
      show={show}
      onButtonClick={() => setShow(o => !o)}
      onDoneButtonClick={() => setShow(false)}
      onOutsideClick={() => setShow(false)}
    >
      <FilterDropdown.Toggle
        size="sm"
        startIcon={<IconZap size={2} />}
        aria-label={`Promotion status${values.length > 0 ? ` (${values.length})` : ''} filter`}
      >
        Promotion status{values.length > 0 ? ` (${values.length})` : ''}
      </FilterDropdown.Toggle>
      {/*
        No header/Done row here — per the reference screenshot, this menu is
        just the checklist, with no title and no explicit close button
        (Escape, an outside click, or re-toggling the trigger all close it).
        `Filters`' own menu below keeps its `FilterMenuHeader`; this is scoped
        to Promotion status only.
      */}
      <FilterDropdown.Menu width={264}>
        <div className={vstack({ alignItems: 'stretch', gap: '0', p: '200' })}>
          {options.map((option, index) => {
            const selected = values.includes(option.value)
            // A divider directly under the last item in a consecutive run of
            // selected rows, separating them from the unselected rest — the
            // screenshot shows exactly this under "Actively promoted".
            const nextSelected = index < options.length - 1 && values.includes(options[index + 1].value)
            const showDividerAfter = selected && !nextSelected
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => toggleValue(option.value)}
                aria-pressed={selected}
                className={hstack({
                  justifyContent: 'flex-start',
                  gap: '300',
                  textAlign: 'left',
                  textStyle: 'bodyMd',
                  color: 'text.base',
                  bg: selected ? 'bg.alternate' : 'transparent',
                  borderRadius: '200',
                  border: 'none',
                  borderBottomWidth: showDividerAfter ? '100' : '0',
                  borderBottomStyle: 'solid',
                  borderColor: 'border.base',
                  px: '400',
                  py: '400',
                  cursor: 'pointer',
                  _hover: { bg: 'bg.alternate' },
                })}
              >
                <span
                  className={css({
                    w: '20px',
                    h: '20px',
                    flexShrink: '0',
                    display: 'inline-flex',
                    alignItems: 'center',
                  })}
                  aria-hidden="true"
                >
                  {selected && <IconCheck size={3} />}
                </span>
                {option.text}
              </button>
            )
          })}
        </div>
      </FilterDropdown.Menu>
    </FilterDropdown>
  )
}

// ─── Filters panel ────────────────────────────────────────────────────────────
// Figma "RealPro Dashboard - Production file", node 4801:114850 — a 747px
// right-side drawer, not the small popover this button used to open. Its
// Code Connect snippets point at `@moveinc/rdc-ui-pro` (not installed in this
// project) and v3 `@rdc-npm/rdc-ui` (`ModalHeader`/`ModalFooter`/
// `FormHelperText`) — reconciled here to the equivalents this project's
// installed `@rdc-npm/rdc-ui-v4` already ships: `Modal` with
// `layout="drawer"` for the panel itself, `AutocompleteMultiselect` for the
// Agents/Office chip inputs, `PickerGroup`/`Picker` for Property type, and
// `Toggle` for Duplicate listings.

const ALL_AGENTS = Array.from(new Set([...ROWS, ...SOLD_ROWS].map(row => row.agent))).sort()
// No dedicated "office" field exists in the mock data — Figma's own example
// ("Pawleys Island, SC") doesn't match this project's Austin/Dallas listings
// either, so offices are derived from the cities that already appear in
// `cityStateZip` rather than inventing an unrelated location.
const ALL_OFFICES = Array.from(
  new Set([...ROWS, ...SOLD_ROWS].map(row => row.cityStateZip.split(',').slice(0, 2).join(',').trim())),
).sort()

const PROPERTY_TYPES = ['All', 'House', 'Condo', 'Townhome', 'Multi family', 'Mobile', 'Farm', 'Land'] as const

// `AutocompleteMultiselect`'s dropdown panel reads its stacking z-index from
// `PortalTargetContext`, which is meant to lift it above an ancestor `<Modal>`
// automatically — but inside this drawer it still resolves to a z-index below
// the Modal's own (1050 > the panel's 1000), rendering the suggestion list
// behind the drawer and making it invisible/unclickable. Forcing it higher via
// `dropdownPanelProps.className` (the component's own escape hatch) works
// around it without touching the shared floating-ui positioning styles.
const AUTOCOMPLETE_PANEL_ABOVE_DRAWER = css({ zIndex: 'popover' })

export interface FiltersState {
  agents: string[]
  offices: string[]
  propertyType: (typeof PROPERTY_TYPES)[number]
  duplicatesOnly: boolean
}

export const EMPTY_FILTERS: FiltersState = {
  agents: [],
  offices: [],
  propertyType: 'All',
  duplicatesOnly: false,
}

function filtersActive(filters: FiltersState): boolean {
  return filterCount(filters) > 0
}

function filterCount(filters: FiltersState): number {
  return (
    filters.agents.length +
    filters.offices.length +
    (filters.propertyType !== 'All' ? 1 : 0) +
    (filters.duplicatesOnly ? 1 : 0)
  )
}

function FiltersDrawer({
  open,
  onClose,
  filters,
  onApply,
  resultCount,
}: {
  open: boolean
  onClose: () => void
  filters: FiltersState
  onApply: (next: FiltersState) => void
  /** Result count for the *draft* selection below, live as it's edited. */
  resultCount: (draft: FiltersState) => number
}) {
  // A local draft, applied only on "Show results" — editing Agents shouldn't
  // filter the table live behind the drawer, and Cancel/close-without-saving
  // should discard in-progress picks rather than leaving them half-applied.
  const [draft, setDraft] = useState<FiltersState>(filters)

  useEffect(() => {
    if (open) setDraft(filters)
  }, [open, filters])

  const count = resultCount(draft)

  return (
    <Modal open={open} onClose={onClose} layout="drawer" drawerPosition="right" width="747px">
      <Modal.Header title="Filters" />
      <Modal.Body>
        <div className={vstack({ alignItems: 'stretch', gap: '700' })}>
          <div className={vstack({ alignItems: 'stretch', gap: '300' })}>
            <h3 className={css({ textStyle: 'headingSm', color: 'text.base' })}>Agents</h3>
            <AutocompleteMultiselect
              items={ALL_AGENTS}
              selectedValues={draft.agents}
              onSelectedValuesChange={values => setDraft(d => ({ ...d, agents: values }))}
              label="Agent search"
              dropdownPanelProps={{ className: AUTOCOMPLETE_PANEL_ABOVE_DRAWER }}
            />
          </div>

          <div className={vstack({ alignItems: 'stretch', gap: '300' })}>
            <h3 className={css({ textStyle: 'headingSm', color: 'text.base' })}>Office</h3>
            <AutocompleteMultiselect
              items={ALL_OFFICES}
              selectedValues={draft.offices}
              onSelectedValuesChange={values => setDraft(d => ({ ...d, offices: values }))}
              label="Office search"
              dropdownPanelProps={{ className: AUTOCOMPLETE_PANEL_ABOVE_DRAWER }}
            />
          </div>

          <div className={vstack({ alignItems: 'stretch', gap: '300' })}>
            <h3 className={css({ textStyle: 'headingSm', color: 'text.base' })}>Property type</h3>
            <PickerGroup layout="inline">
              {PROPERTY_TYPES.map(type => (
                <Picker
                  key={type}
                  id={`property-type-${type}`}
                  name="property-type"
                  type="radio"
                  labelText={type}
                  checked={draft.propertyType === type}
                  onChange={() => setDraft(d => ({ ...d, propertyType: type }))}
                />
              ))}
            </PickerGroup>
          </div>

          <div className={hstack({ justifyContent: 'space-between', alignItems: 'center', gap: '400' })}>
            <span className={hstack({ gap: '200', alignItems: 'center' })}>
              <span className={css({ textStyle: 'bodyMd', fontWeight: 'medium', color: 'text.base' })}>
                Show duplicate listings
              </span>
              <Tooltip body="Listings whose address matches another listing in your account.">
                <IconInfoSm size={2} />
              </Tooltip>
            </span>
            <Toggle
              checked={draft.duplicatesOnly}
              onChange={(_e, checked) => setDraft(d => ({ ...d, duplicatesOnly: checked }))}
            />
          </div>
        </div>
      </Modal.Body>
      <Modal.Footer>
        <div className={hstack({ justifyContent: 'space-between', alignItems: 'center', width: '100%' })}>
          <Link
            onClick={() => setDraft(EMPTY_FILTERS)}
            size="inline"
            className={css({ textStyle: 'bodySm', fontWeight: 'medium' })}
          >
            Reset filters
          </Link>
          <Button
            styleType="Primary"
            onClick={() => {
              onApply(draft)
              onClose()
            }}
          >
            Show {count} result{count === 1 ? '' : 's'}
          </Button>
        </div>
      </Modal.Footer>
    </Modal>
  )
}

// ─── Main screen ──────────────────────────────────────────────────────────────

type TabValue = 'for-sale' | 'for-rent' | 'sold'

export default function ListingsScreen({
  onSelectListing,
  onSelectSoldListing,
  onPromoteListings,
}: {
  onSelectListing?: (row: ListingRow) => void
  onSelectSoldListing?: (row: SoldRow) => void
  /** The header's "Promote listings" button — opens the bulk-promote takeover. */
  onPromoteListings?: () => void
}) {
  const [tab, setTab] = useState<TabValue>('for-sale')
  const [promotionStatuses, setPromotionStatuses] = useState<string[]>([])
  const [filters, setFilters] = useState<FiltersState>(EMPTY_FILTERS)
  const [filtersDrawerOpen, setFiltersDrawerOpen] = useState(false)
  const [searchValue, setSearchValue] = useState('')
  const tableWrapperRef = useRef<HTMLDivElement>(null)

  // Subscribes this screen to the promotion store, so the banner and the table's
  // Promotion status column re-render when a promotion is launched.
  usePromotionStore()
  const [toastOpen, setToastOpen] = useState(false)
  const singlePromote = useSinglePromote(row => {
    promoteRow(row.id)
    setToastOpen(true)
  })

  // The sticky Property column's divider is drawn unconditionally by the Table
  // component. Gate it behind a `data-scrolled` attribute (toggled imperatively
  // on scroll, not React state, to avoid re-rendering on every scroll tick) so
  // it only appears once the table has actually been scrolled horizontally.
  // Table doesn't forward `ref` (its source targets React 19's ref-as-prop,
  // but this project is on React 18), so the DOM node is found via querySelector
  // on a wrapping div instead of a ref passed directly to <Table>.
  useEffect(() => {
    const tableEl = tableWrapperRef.current?.querySelector('table')
    const scrollContainer = tableEl?.parentElement
    if (!tableEl || !scrollContainer) return
    const onScroll = () => {
      tableEl.dataset.scrolled = scrollContainer.scrollLeft > 0 ? 'true' : 'false'
    }
    onScroll()
    scrollContainer.addEventListener('scroll', onScroll)
    return () => scrollContainer.removeEventListener('scroll', onScroll)
  }, [])

  const isSold = tab === 'sold'

  const applyFilters = <T extends { agent: string; cityStateZip: string; addressLine1: string }>(
    rows: T[],
    f: FiltersState,
  ): T[] => {
    let result = rows
    if (f.agents.length > 0) result = result.filter(row => f.agents.includes(row.agent))
    if (f.offices.length > 0) {
      result = result.filter(row => f.offices.includes(row.cityStateZip.split(',').slice(0, 2).join(',').trim()))
    }
    // The mock data models every listing as a single-family house — there's no
    // condo/townhome/etc. to genuinely match, so any other Property type
    // filter truthfully returns no results rather than faking a match.
    if (f.propertyType !== 'All' && f.propertyType !== 'House') result = []
    if (f.duplicatesOnly) {
      const allAddresses = [...ROWS, ...SOLD_ROWS].map(row => row.addressLine1)
      const duplicated = new Set(
        allAddresses.filter((address, index) => allAddresses.indexOf(address) !== index),
      )
      result = result.filter(row => duplicated.has(row.addressLine1))
    }
    return result
  }

  const promotionFilteredRows =
    promotionStatuses.length === 0
      ? ROWS
      : ROWS.filter(row => promotionStatuses.includes(promotionFilterValue(effectivePromotion(row))))

  const promotionFilteredSoldRows =
    promotionStatuses.length === 0
      ? SOLD_ROWS
      : SOLD_ROWS.filter(row => promotionStatuses.includes(soldPromotionFilterValue(row.promotion)))

  const visibleRows = applyFilters(promotionFilteredRows, filters)
  const visibleSoldRows = applyFilters(promotionFilteredSoldRows, filters)

  const handleTabChange = (nextTab: TabValue) => {
    setTab(nextTab)
    setPromotionStatuses([])
    setFilters(EMPTY_FILTERS)
  }

  const hasActiveFilters = promotionStatuses.length > 0 || filtersActive(filters)

  const resetAllFilters = () => {
    setPromotionStatuses([])
    setFilters(EMPTY_FILTERS)
  }

  return (
    <div className={vstack({ alignItems: 'stretch', gap: '600', width: '100%', maxW: '1076px' })}>
      {/* Page header */}
      <div className={hstack({ justifyContent: 'space-between', alignItems: 'center' })}>
        {/* Figma's Desktop/Heading Lg is weight 600; the headingLg textStyle
            resolves to 700, so the weight is set explicitly. */}
        <h1 className={css({ textStyle: 'headingLg', fontWeight: 'semibold', color: 'text.base' })}>
          Listings
        </h1>
        <Button styleType="Primary" startIcon={<IconZap size={2} />} onClick={onPromoteListings}>
          Promote listings
        </Button>
      </div>

      {/* Spotlight promotions banner */}
      <Card styleType="card" bordered spacing="600">
        <Card.Content
          className={hstack({ justifyContent: 'flex-start', alignItems: 'center', gap: '300' })}
        >
          <IconZap />
          <span className={css({ textStyle: 'headingMd', fontWeight: 'semibold', color: 'text.base' })}>
            {promotionsAvailableLabel(availablePromotions())}
          </span>
        </Card.Content>
      </Card>

      {/* Listings table card */}
      <Card styleType="card" bordered spacing="0">
        <Card.Content className={css({ p: '0' })}>
          {/* Table title row — results counter alone on its own row */}
          <div className={css({ px: '600', pt: '600', pb: '500' })}>
            <ResultsCounter count={isSold ? SOLD_ROWS.length : 246} />
          </div>

          {/* Entry row — search + view switch, side by side below the counter */}
          <div
            className={hstack({
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '500',
              px: '600',
              pb: '500',
              flexWrap: 'wrap',
            })}
          >
            <div className={css({ flex: '1', minW: '260px', maxW: '328px' })}>
              <Autocomplete
                items={isSold ? SOLD_SEARCH_ITEMS : SEARCH_ITEMS}
                inputValue={searchValue}
                onInputChange={setSearchValue}
                label="Search for a listing"
                labelPlacement="infield"
                startAddon={
                  <InputAddon position="start">
                    <IconMagnifyingGlass size={2} />
                  </InputAddon>
                }
              />
            </div>
            <ContentSwitch size="lg">
              <ContentSwitch.Item selected={tab === 'for-sale'} onClick={() => handleTabChange('for-sale')}>
                For sale
              </ContentSwitch.Item>
              <ContentSwitch.Item selected={tab === 'for-rent'} onClick={() => handleTabChange('for-rent')}>
                For rent
              </ContentSwitch.Item>
              <ContentSwitch.Item selected={tab === 'sold'} onClick={() => handleTabChange('sold')}>
                Sold
              </ContentSwitch.Item>
            </ContentSwitch>
          </div>

          <div
            className={css({ borderBottomWidth: '100', borderBottomStyle: 'solid', borderColor: 'border.base' })}
          />

          {/* Filter row */}
          <div
            className={hstack({
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '300',
              p: '600',
              bg: 'bg.base',
              flexWrap: 'wrap',
            })}
          >
            <div className={hstack({ gap: '300', flexWrap: 'wrap' })}>
              <PromotionStatusFilter
                values={promotionStatuses}
                onChange={setPromotionStatuses}
                options={isSold ? SOLD_PROMOTION_STATUS_OPTIONS : PROMOTION_STATUS_OPTIONS}
              />
              <FilterButton
                size="sm"
                startIcon={<IconFilter size={2} />}
                onClick={() => setFiltersDrawerOpen(true)}
                aria-label={`Filters${filterCount(filters) > 0 ? ` (${filterCount(filters)})` : ''} filter`}
              >
                Filters{filterCount(filters) > 0 ? ` (${filterCount(filters)})` : ''}
              </FilterButton>
            </div>
            {hasActiveFilters && (
              <Link
                onClick={resetAllFilters}
                size="inline"
                className={css({ textStyle: 'bodySm', fontWeight: 'medium' })}
              >
                Reset
              </Link>
            )}
          </div>

          <FiltersDrawer
            open={filtersDrawerOpen}
            onClose={() => setFiltersDrawerOpen(false)}
            filters={filters}
            onApply={setFilters}
            resultCount={draft =>
              isSold
                ? applyFilters(promotionFilteredSoldRows, draft).length
                : applyFilters(promotionFilteredRows, draft).length
            }
          />

          {/* Data table */}
          <div ref={tableWrapperRef}>
          {isSold ? (
          <Table
            lines
            fadeOverflow
            stickyColumn="start"
            className={stickyDividerGateStyles}
            containerClassName={css({ maxH: 'none' })}
          >
            <Table.Header>
              <Table.Row bgColor="secondary">
                <Table.Cell as="th" scope="col" style={{ minWidth: SOLD_COL_WIDTHS.property, whiteSpace: 'nowrap' }}>
                  Property
                </Table.Cell>
                <Table.Cell as="th" scope="col" style={{ minWidth: SOLD_COL_WIDTHS.agent, whiteSpace: 'nowrap' }}>
                  Agent
                </Table.Cell>
                <Table.Cell as="th" scope="col" style={{ minWidth: SOLD_COL_WIDTHS.soldDate, whiteSpace: 'nowrap' }}>
                  <SortableHeaderLabel label="Sold date" Icon={IconSortDownSm} />
                </Table.Cell>
                <Table.Cell as="th" scope="col" style={{ minWidth: SOLD_COL_WIDTHS.promotion, whiteSpace: 'nowrap' }}>
                  Promotion status
                </Table.Cell>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {visibleSoldRows.map(row => (
                <Table.Row key={row.id}>
                  <Table.Cell style={{ minWidth: SOLD_COL_WIDTHS.property, height: '96px' }}>
                    <div className={hstack({ gap: '400', alignItems: 'flex-start' })}>
                      <Thumbnail rowId={row.id} />
                      <div className={vstack({ alignItems: 'flex-start', gap: '100' })}>
                        <Link
                          href="#"
                          size="inline"
                          underline="default"
                          onClick={event => {
                            event.preventDefault()
                            onSelectSoldListing?.(row)
                          }}
                          className={css({ textStyle: 'bodySm', fontWeight: 'medium', color: 'text.base' })}
                        >
                          {row.addressLine1}
                          <br />
                          {row.cityStateZip}
                        </Link>
                        <p className={css({ textStyle: 'bodySm', color: 'text.alternate' })}>{row.price}</p>
                      </div>
                    </div>
                  </Table.Cell>
                  <Table.Cell style={{ minWidth: SOLD_COL_WIDTHS.agent }}>
                    <Link
                      href="#"
                      size="inline"
                      className={css({ textStyle: 'bodySm', fontWeight: 'medium', whiteSpace: 'nowrap' })}
                    >
                      {row.agent}
                    </Link>
                  </Table.Cell>
                  <Table.Cell style={{ minWidth: SOLD_COL_WIDTHS.soldDate }}>
                    <div className={vstack({ alignItems: 'flex-start', gap: '100' })}>
                      <span className={css({ textStyle: 'bodySm', fontWeight: 'medium', color: 'text.base' })}>
                        {formatRealDate(liveDaysAgo(row.daysAgo))}
                      </span>
                      <span className={css({ textStyle: 'bodySm', color: 'text.alternate', whiteSpace: 'nowrap' })}>
                        {row.dateStatus === 'sold' ? 'Sold' : 'Off-market'} {liveDaysAgo(row.daysAgo)} days ago
                      </span>
                    </div>
                  </Table.Cell>
                  <Table.Cell style={{ minWidth: SOLD_COL_WIDTHS.promotion }}>
                    <SoldPromotionStatusCell promotion={row.promotion} />
                  </Table.Cell>
                </Table.Row>
              ))}
              {visibleSoldRows.length === 0 && (
                <Table.Row>
                  <Table.Cell colSpan={4} style={{ textAlign: 'center' }}>
                    <span className={css({ textStyle: 'bodySm', color: 'text.alternate' })}>
                      No listings match the selected promotion status.
                    </span>
                  </Table.Cell>
                </Table.Row>
              )}
            </Table.Body>
          </Table>
          ) : (
          <Table
            lines
            fadeOverflow
            stickyColumn="start"
            className={stickyDividerGateStyles}
            containerClassName={css({ maxH: 'none' })}
          >
            <Table.Header>
              <Table.Row bgColor="secondary">
                <Table.Cell as="th" scope="col" style={{ minWidth: COL_WIDTHS.property, whiteSpace: 'nowrap' }}>
                  Property
                </Table.Cell>
                <Table.Cell as="th" scope="col" style={{ minWidth: COL_WIDTHS.agent, whiteSpace: 'nowrap' }}>
                  Agent
                </Table.Cell>
                <Table.Cell as="th" scope="col" style={{ minWidth: COL_WIDTHS.listDate, whiteSpace: 'nowrap' }}>
                  <SortableHeaderLabel label="List date" Icon={IconSortDownSm} />
                </Table.Cell>
                <Table.Cell as="th" scope="col" style={{ minWidth: COL_WIDTHS.promotion, whiteSpace: 'nowrap' }}>
                  Promotion status
                </Table.Cell>
                <Table.Cell as="th" scope="col" style={{ minWidth: COL_WIDTHS.completeness, whiteSpace: 'nowrap' }}>
                  <div className={hstack({ gap: '100', alignItems: 'center' })}>
                    <span>Completeness</span>
                    <InfoTooltipIcon body="How much of your listing's information and media is complete." />
                  </div>
                </Table.Cell>
                <Table.Cell as="th" scope="col" style={{ minWidth: COL_WIDTHS.searchAppearances, whiteSpace: 'nowrap' }}>
                  <SortableHeaderLabel label="Search appearances" Icon={IconSortSm} />
                </Table.Cell>
                <Table.Cell as="th" scope="col" style={{ minWidth: COL_WIDTHS.views, whiteSpace: 'nowrap' }}>
                  <SortableHeaderLabel label="Views" Icon={IconSortSm} />
                </Table.Cell>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {visibleRows.map(row => {
                const metrics = effectiveMetrics(row)
                return (
                <Table.Row key={row.id}>
                  <Table.Cell style={{ minWidth: COL_WIDTHS.property, height: '96px' }}>
                    <PropertyCell row={row} onSelect={() => onSelectListing?.(row)} />
                  </Table.Cell>
                  <Table.Cell style={{ minWidth: COL_WIDTHS.agent }}>
                    <Link
                      href="#"
                      size="inline"
                      className={css({
                        textStyle: 'bodySm',
                        fontWeight: 'medium',
                        whiteSpace: 'nowrap',
                      })}
                    >
                      {row.agent}
                    </Link>
                  </Table.Cell>
                  <Table.Cell style={{ minWidth: COL_WIDTHS.listDate }}>
                    <div className={vstack({ alignItems: 'flex-start', gap: '100' })}>
                      <span className={css({ textStyle: 'bodySm', fontWeight: 'medium', color: 'text.base' })}>
                        {formatRealDate(liveDaysAgo(row.daysAgo))}
                      </span>
                      <span className={css({ textStyle: 'bodySm', color: 'text.alternate' })}>
                        {liveDaysAgo(row.daysAgo)} days ago
                      </span>
                    </div>
                  </Table.Cell>
                  <Table.Cell style={{ minWidth: COL_WIDTHS.promotion }}>
                    <PromotionStatusCell row={row} onPromote={singlePromote.requestPromote} />
                  </Table.Cell>
                  <Table.Cell style={{ minWidth: COL_WIDTHS.completeness }}>
                    <CompletenessCell row={row} />
                  </Table.Cell>
                  <Table.Cell style={{ minWidth: COL_WIDTHS.searchAppearances }}>
                    <MetricCell value={metrics.searchAppearances} trend={metrics.trend} />
                  </Table.Cell>
                  <Table.Cell style={{ minWidth: COL_WIDTHS.views }}>
                    <MetricCell value={metrics.views} trend={metrics.viewsTrend} />
                  </Table.Cell>
                </Table.Row>
                )
              })}
              {visibleRows.length === 0 && (
                <Table.Row>
                  <Table.Cell colSpan={7} style={{ textAlign: 'center' }}>
                    <span className={css({ textStyle: 'bodySm', color: 'text.alternate' })}>
                      No listings match the selected promotion status.
                    </span>
                  </Table.Cell>
                </Table.Row>
              )}
            </Table.Body>
          </Table>
          )}
          </div>
        </Card.Content>
      </Card>

      {singlePromote.modal}
      <PromotionToast show={toastOpen} onClose={() => setToastOpen(false)} />
    </div>
  )
}
