import React, { useState, useRef, useEffect } from 'react'
import {
  Breadcrumbs,
  Button,
  Link,
  Avatar,
  Tag,
  Tabs,
  ProgressBar,
  CardMedia,
  Tooltip,
} from '@rdc-npm/rdc-ui-v4'
import {
  IconZap,
  IconCalendar,
  IconOpen,
  IconChevronUp,
  IconChevronDown,
  IconHome,
  IconCheck,
} from '@rdc-npm/rdc-ui-v4/illustrations'
import { css } from 'styled-system/css'
import { hstack, vstack } from 'styled-system/patterns'
import type { ListingRow, SoldRow } from './ListingsScreen'
import { belowCompletenessBar } from './ListingsScreen'
import { getPropertyImage } from './propertyImages'
import { toInsightsListing, toInsightsListingFromSold } from './insightsAdapter'
import { formatShortDate, getClockOffsetDays } from './insightsSeries'
import { promotedStartIsoFor, promoteRow, usePromotionStore } from './promotionStore'
import { useSinglePromote } from './useSinglePromote'
import { PromotionToast } from './PromotionToast'
import { ListingPerformance } from './ListingPerformance'
import { EmailEngagement } from './InsightsEmailEngagement'

/**
 * `SoldRow` (src/ListingsScreen.tsx) is the only one of the two with
 * `dateStatus` — `soldDate` used to be that discriminator, but it was removed
 * from `SoldRow` when sold/list dates became computed live via
 * `formatRealDate`/`liveDaysAgo` instead of a stored string, which silently
 * made this always return false (every sold listing rendered as a blank page,
 * since `toInsightsListing` then ran on a row missing `trend`/`views`/etc.).
 */
function isSoldRow(listing: ListingRow | SoldRow): listing is SoldRow {
  return 'dateStatus' in listing
}

// ─── Listing detail — Figma node 6420:55208 ───────────────────────────────────
// Header status variants come from node 6408:55447 ("Individual Listing: Shell"),
// a 6 × 2 matrix: MLS status (For Sale / New Construction / Pending / Contingent
// / Sold / Off-market) × promotion state (Not promoted / Promoted).

export type MlsStatus =
  | 'forSale'
  | 'newConstruction'
  | 'pending'
  | 'contingent'
  | 'sold'
  | 'offMarket'

// Tag color + label per MLS status, read off the status matrix.
const MLS_STATUS_TAG: Record<MlsStatus, { label: string; color: 'green' | 'yellow' | 'gray' }> = {
  forSale: { label: 'For Sale', color: 'green' },
  newConstruction: { label: 'New Construction', color: 'green' },
  pending: { label: 'Pending', color: 'yellow' },
  contingent: { label: 'Contingent', color: 'yellow' },
  sold: { label: 'Sold', color: 'gray' },
  offMarket: { label: 'Off-market', color: 'gray' },
}

// Pending and Contingent listings show no promotion date range in the meta row
// (see the matrix — the "Promoted" tag appears but the date range does not).
const SHOWS_PROMOTION_RANGE: Record<MlsStatus, boolean> = {
  forSale: true,
  newConstruction: true,
  pending: false,
  contingent: false,
  sold: true,
  offMarket: true,
}

export interface ListingDetail {
  mlsStatus: MlsStatus
  daysOnMarket: number
  listedDate: string
  /** Set on sold listings — renders "Sold: <date>" in the meta row. */
  soldDate?: string
  /** Set on off-market listings — renders "Off-market: <date>" in the meta row. */
  offMarketDate?: string
  /** Promotion window, e.g. "Jul 8 – Present". Only shown when promoted. */
  promotedRange?: string
  /** Which of the 12 canonical items this listing has already satisfied. */
  completedIds: ItemId[]
  /**
   * Sold-listing-only: feeds the Insights tab's tiles and chart. `SoldRow`
   * (src/ListingsScreen.tsx) carries no traffic numbers or ISO dates — its
   * sold-tab table only shows Property/Agent/Sold date/Promotion status — so
   * this is the one place that data lives for a sold listing.
   */
  soldInsights?: {
    soldDateIso: string
    /** Powers the "For sale window" option alongside "Promotion window" on a
     * sold, previously-promoted listing's Insights tab. */
    listedDateIso: string
    searchAppearances: number
    searchAppearancesTrend: number
    views: number
    viewsTrend: number
    promotion: { kind: 'never' } | { kind: 'promoted'; startIso: string; endIso: string }
  }
}

interface CompletenessItem {
  id: ItemId
  title: string
  /** Completeness points this item is worth, e.g. 43.8 → "+43.8%". */
  lift: number
  description: string
}

// ─── Completeness items — Figma node 6148:24189 ───────────────────────────────
// The full canonical list of 12 items, in Figma's order. Each item has one copy
// deck used in both states: incomplete shows the title with its "+N%" lift tag,
// complete shows the same title and description with a green "Completed" tag.

export type ItemId =
  | 'photos'
  | 'listPrice'
  | 'propertyType'
  | 'bedrooms'
  | 'bathrooms'
  | 'description'
  | 'sqFt'
  | 'garage'
  | 'garageSpots'
  | 'stories'
  | 'year'
  | 'hoa'

const COMPLETENESS_ITEMS: CompletenessItem[] = [
  {
    id: 'photos',
    title: 'Add at least 11 photos',
    lift: 43.8,
    description:
      'Listings that sell in your area and get more interest from potential buyers have at least 11 photos',
  },
  {
    id: 'listPrice',
    title: 'Add list price',
    lift: 7.3,
    description:
      'Listing prices are required when listing a property, 50% of potential buyers only filter and value price',
  },
  {
    id: 'propertyType',
    title: 'Add property type',
    lift: 7.3,
    description:
      'Property type is a required field, over 85% of daily searches of homes for sale start by filtering for property type',
  },
  {
    id: 'bedrooms',
    title: 'Add number of full bedrooms',
    lift: 7.3,
    description:
      'Number of bedrooms is required, potential buyers express interest in it 280% more than other field',
  },
  {
    id: 'bathrooms',
    title: 'Add number of full bathrooms',
    lift: 7.3,
    description:
      'Number of bathrooms is required, potential buyers express interest in it 240% more than other fields',
  },
  {
    id: 'description',
    title: 'Add a description/property bio',
    lift: 7.3,
    description:
      'Assist in answering potential buyers early questions by providing details in the description',
  },
  {
    id: 'sqFt',
    title: 'Add square feet of living area',
    lift: 7.3,
    description:
      'Potential buyers value living area (sq ft) of the property 152% more than other property features',
  },
  {
    id: 'garage',
    title: 'Add garage type',
    lift: 3.6,
    description: 'Does the listing have a garage? 12% of potential buyers value this feature the most',
  },
  {
    id: 'garageSpots',
    title: 'How many garage spots are there?',
    lift: 3.6,
    description: 'If the listing has a garage, please document the number of parking spaces',
  },
  {
    id: 'stories',
    title: 'Add number of stories (floors)',
    lift: 3.6,
    description:
      'Potential buyers express interest in the # of stories (floors/levels) 145% more than other property features',
  },
  {
    id: 'year',
    title: 'What year was the property built?',
    lift: 2.9,
    description:
      'To ensure potential buyers are accurately filtering for this property, add in the year it was built',
  },
  {
    id: 'hoa',
    title: 'Is there an HOA/Association Fee?',
    lift: 2.9,
    description:
      'About 16% of potential buyers place value on knowing the homeowner association (HOA) amount/fees',
  },
]

function itemsFor(ids: ItemId[]): CompletenessItem[] {
  // Keep Figma's ordering regardless of the order ids were listed in.
  return COMPLETENESS_ITEMS.filter(item => ids.includes(item.id))
}

function recommendedFor(detail: ListingDetail): CompletenessItem[] {
  return COMPLETENESS_ITEMS.filter(item => !detail.completedIds.includes(item.id))
}

function completedFor(detail: ListingDetail): CompletenessItem[] {
  return itemsFor(detail.completedIds)
}

// The lift values are what the progress bar is measured in: a fully complete
// listing is 100%, and each outstanding item subtracts its own "+N%". Figma's
// twelve lifts total 104.2, so a listing with nothing done floors at 0.
function completenessPercent(detail: ListingDetail): number {
  const outstanding = recommendedFor(detail).reduce((sum, item) => sum + item.lift, 0)
  return Math.max(0, Math.round(100 - outstanding))
}

// Matches the table's own "Action needed" vs. "Promote" cutoff
// (src/ListingsScreen.tsx's `ACTION_NEEDED_BELOW`) — a listing that isn't
// eligible to promote there shouldn't be eligible here either.
const MIN_COMPLETENESS_TO_PROMOTE = 75

// The four items an MLS feed always supplies, so most listings start here.
const MLS_BASELINE: ItemId[] = ['listPrice', 'propertyType', 'bedrooms', 'bathrooms']

// Per-row detail data. The status matrix in Figma covers all 12 header states, so
// the ten table rows are spread across them to make each variant reachable. The
// completed sets are varied so the Recommended list differs row to row.
const DETAILS_BY_ROW: Record<string, ListingDetail> = {
  'row-1': {
    mlsStatus: 'forSale',
    daysOnMarket: 5,
    listedDate: 'Jun 30, 2026',
    completedIds: [...MLS_BASELINE, 'photos', 'sqFt', 'garage', 'year'],
  },
  'row-2': {
    mlsStatus: 'newConstruction',
    daysOnMarket: 5,
    listedDate: 'Jun 30, 2026',
    completedIds: [...MLS_BASELINE],
  },
  'row-3': {
    mlsStatus: 'pending',
    daysOnMarket: 8,
    listedDate: 'Jun 30, 2026',
    completedIds: [...MLS_BASELINE, 'photos', 'description'],
  },
  'row-4': {
    // Was 'contingent' — most of the eligible-for-promotion rows should read
    // as ordinary active listings, not ones already under contract.
    mlsStatus: 'forSale',
    daysOnMarket: 8,
    listedDate: 'Jun 30, 2026',
    completedIds: COMPLETENESS_ITEMS.filter(i => i.id !== 'hoa').map(i => i.id),
  },
  'row-5': {
    mlsStatus: 'forSale',
    daysOnMarket: 17,
    listedDate: 'Jun 30, 2026',
    promotedRange: 'Jul 8 – Present',
    // 'photos' restored — this listing now has a real photo of its own (a
    // stock exterior, see propertyImages.ts), so it's back to claiming the
    // credit for having one.
    completedIds: [...MLS_BASELINE, 'photos', 'sqFt', 'description', 'garage', 'garageSpots'],
  },
  'row-6': {
    mlsStatus: 'offMarket',
    daysOnMarket: 17,
    listedDate: 'Jun 30, 2026',
    offMarketDate: 'Jul 20, 2026',
    completedIds: [...MLS_BASELINE, 'sqFt', 'year', 'hoa'],
  },
  'row-7': {
    mlsStatus: 'sold',
    daysOnMarket: 19,
    listedDate: 'Jun 30, 2026',
    soldDate: 'Jul 20, 2026',
    completedIds: [...MLS_BASELINE, 'description'],
  },
  'row-8': {
    mlsStatus: 'newConstruction',
    daysOnMarket: 27,
    listedDate: 'Jun 30, 2026',
    promotedRange: 'Jul 8 – Present',
    // Everything done — exercises the empty-Recommended state.
    completedIds: COMPLETENESS_ITEMS.map(i => i.id),
  },
  'row-9': {
    mlsStatus: 'contingent',
    daysOnMarket: 27,
    listedDate: 'Jun 30, 2026',
    promotedRange: 'Jul 8 – Present',
    completedIds: COMPLETENESS_ITEMS.filter(i => i.id !== 'stories' && i.id !== 'hoa').map(i => i.id),
  },
  'row-10': {
    // Was 'pending' — most of the eligible-for-promotion rows should read as
    // ordinary active listings, not ones already under contract.
    mlsStatus: 'forSale',
    daysOnMarket: 8,
    listedDate: 'Jun 30, 2026',
    // Was completely empty (0% complete), which read as a contradiction
    // once paired with real search/view traffic in the table — a listing
    // with almost nothing filled in shouldn't have meaningful performance
    // numbers. Still clearly incomplete (35%), just no longer implausible.
    completedIds: [...MLS_BASELINE, 'description', 'year'],
  },

  // ── Sold tab — Figma node 7570:50970 ("Sold + previously promoted" Insights) ──
  // Traffic numbers are reused from each address's For sale row (src/ListingsScreen.tsx
  // ROWS) rather than invented fresh, the same reuse this file's propertyImages.ts
  // already does for these rows' photos — it's the same property.
  'sold-1': {
    mlsStatus: 'sold',
    daysOnMarket: 20,
    listedDate: 'Jun 30, 2026',
    soldDate: 'Jul 20, 2026',
    promotedRange: 'Jul 8 - Jul 20, 2026',
    completedIds: COMPLETENESS_ITEMS.map(i => i.id),
    soldInsights: {
      soldDateIso: '2026-07-20',
      listedDateIso: '2026-06-30',
      searchAppearances: 1243,
      searchAppearancesTrend: 28,
      views: 421,
      viewsTrend: 19,
      promotion: { kind: 'promoted', startIso: '2026-07-08', endIso: '2026-07-20' },
    },
  },
  'sold-2': {
    mlsStatus: 'sold',
    daysOnMarket: 15,
    listedDate: 'Jun 20, 2026',
    soldDate: 'Jul 5, 2026',
    completedIds: COMPLETENESS_ITEMS.map(i => i.id),
    soldInsights: {
      soldDateIso: '2026-07-05',
      listedDateIso: '2026-06-20',
      searchAppearances: 892,
      searchAppearancesTrend: -14,
      views: 214,
      viewsTrend: -22,
      promotion: { kind: 'never' },
    },
  },
  'sold-3': {
    mlsStatus: 'sold',
    daysOnMarket: 39,
    listedDate: 'May 20, 2026',
    soldDate: 'Jun 28, 2026',
    promotedRange: 'Jun 15 - Jun 28, 2026',
    completedIds: COMPLETENESS_ITEMS.map(i => i.id),
    soldInsights: {
      soldDateIso: '2026-06-28',
      listedDateIso: '2026-05-20',
      searchAppearances: 2105,
      searchAppearancesTrend: 45,
      views: 1988,
      viewsTrend: 31,
      promotion: { kind: 'promoted', startIso: '2026-06-15', endIso: '2026-06-28' },
    },
  },
  'sold-4': {
    mlsStatus: 'sold',
    daysOnMarket: 24,
    listedDate: 'Jun 1, 2026',
    soldDate: 'Jun 25, 2026',
    completedIds: COMPLETENESS_ITEMS.map(i => i.id),
    soldInsights: {
      soldDateIso: '2026-06-25',
      listedDateIso: '2026-06-01',
      searchAppearances: 467,
      searchAppearancesTrend: 32,
      views: 190,
      viewsTrend: 26,
      promotion: { kind: 'never' },
    },
  },
  'sold-5': {
    mlsStatus: 'sold',
    daysOnMarket: 28,
    listedDate: 'Jun 10, 2026',
    soldDate: 'Jul 8, 2026',
    completedIds: COMPLETENESS_ITEMS.map(i => i.id),
    soldInsights: {
      soldDateIso: '2026-07-08',
      listedDateIso: '2026-06-10',
      searchAppearances: 534,
      searchAppearancesTrend: 38,
      views: 261,
      viewsTrend: 44,
      promotion: { kind: 'never' },
    },
  },
}

const FALLBACK_DETAIL: ListingDetail = DETAILS_BY_ROW['row-1']

export function getListingDetail(rowId: string): ListingDetail {
  return DETAILS_BY_ROW[rowId] ?? FALLBACK_DETAIL
}

/**
 * Completeness for the listings table's Completeness column. Derived from the
 * same item data the detail page uses, so the two screens can't drift apart.
 */
export function getCompleteness(rowId: string): {
  percent: number
  status: 'success' | 'warning' | 'error'
} {
  const percent = completenessPercent(getListingDetail(rowId))
  const status = percent >= 70 ? 'success' : percent >= 50 ? 'warning' : 'error'
  return { percent, status }
}

/**
 * Whether the listing has photos on file. A listing still showing the "Add at
 * least 11 photos" recommendation has none, so neither the table thumbnail nor
 * the detail hero should show one — the missing photo is the point.
 */
export function hasPhotos(rowId: string): boolean {
  return getListingDetail(rowId).completedIds.includes('photos')
}

// ─── Building blocks ──────────────────────────────────────────────────────────

// 4px separator dot between meta items — exact Figma measurement (node 6420:55229).
function MetaDot() {
  return (
    <span
      className={css({ w: '4px', h: '4px', borderRadius: 'circle', bg: 'text.alternate', flexShrink: '0' })}
      aria-hidden="true"
    />
  )
}

function MetaText({ children }: { children: React.ReactNode }) {
  return (
    <span className={css({ textStyle: 'bodyMd', color: 'text.alternate', whiteSpace: 'nowrap' })}>
      {children}
    </span>
  )
}

// Figma node 6420:55218 is a CardMedia instance at 234 × 156 (3:2). CardMedia
// supplies the aspect ratio but no radius or clipping of its own, so those are
// set here. The photo is decorative — the h1 beside it names the property.
function PropertyMedia({ rowId }: { rowId: string }) {
  const src = hasPhotos(rowId) ? getPropertyImage(rowId) : undefined

  return (
    <CardMedia
      ratio={[3, 2]}
      className={css({
        w: '234px',
        flexShrink: '0',
        // Figma specifies 12px; Haven's radii scale only offers 4/8/16px.
        borderRadius: '[12px]',
        overflow: 'hidden',
        // Tints the frame when there's no photo, so the empty slot still reads
        // as a media well rather than a stray icon.
        bg: 'bg.alternate',
      })}
    >
      {src ? (
        <img src={src} alt="" />
      ) : (
        // No photo on file — a neutral house glyph stands in.
        <div
          className={css({
            w: '100%',
            h: '100%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'text.alternate',
          })}
          aria-hidden="true"
        >
          <IconHome size={5} />
        </div>
      )}
    </CardMedia>
  )
}

// Both states share one card shell: 16px padding, 8px radius, base border
// (node 6148:24189). Incomplete pairs the title with its "+N%" lift tag;
// complete drops the lift and right-aligns a green "Completed" tag.
function CompletenessItemCard({
  item,
  state,
}: {
  item: CompletenessItem
  state: 'incomplete' | 'complete'
}) {
  const isComplete = state === 'complete'

  return (
    <div
      className={css({
        w: '100%',
        display: 'flex',
        alignItems: 'center',
        gap: '700',
        borderWidth: '100',
        borderStyle: 'solid',
        borderColor: 'border.base',
        borderRadius: '200',
        p: '500',
      })}
    >
      {/* Figma sets a 7px gap between title and description — no token matches. */}
      <div
        className={css({
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'flex-start',
          gap: '[7px]',
          flex: '1',
          minW: '0',
        })}
      >
        <div className={hstack({ gap: '300', alignItems: 'center', flexWrap: 'wrap' })}>
          <span className={css({ textStyle: 'bodyMd', fontWeight: 'medium', color: 'text.base' })}>
            {item.title}
          </span>
          {!isComplete && <Tag dataColor="graySubtle">+{item.lift}%</Tag>}
        </div>
        <p className={css({ textStyle: 'bodySm', color: 'text.alternate' })}>{item.description}</p>
      </div>
      {isComplete && (
        <Tag dataColor="green" startIcon={<IconCheck size={2} />} className={css({ flexShrink: '0' })}>
          Completed
        </Tag>
      )}
    </div>
  )
}

function CollapsibleSection({
  title,
  items,
  state,
  emptyMessage,
  defaultOpen,
}: {
  title: string
  items: CompletenessItem[]
  state: 'incomplete' | 'complete'
  emptyMessage: string
  defaultOpen: boolean
}) {
  const [open, setOpen] = useState(defaultOpen)
  const label = `${title} (${items.length})`
  const panelId = `completeness-${title.toLowerCase()}-panel`

  return (
    <div className={vstack({ alignItems: 'stretch', gap: '500' })}>
      {/* Wrapped in an h3 so both sections appear in the heading outline under
          the "Listing completeness" h2. */}
      <h3 className={css({ display: 'contents' })}>
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        aria-expanded={open}
        aria-controls={panelId}
        className={css({
          display: 'inline-flex',
          alignItems: 'center',
          gap: '300',
          alignSelf: 'flex-start',
          bg: 'transparent',
          borderWidth: '0',
          p: '0',
          cursor: 'pointer',
          color: 'text.base',
          textStyle: 'headingSm',
          fontWeight: 'bold',
          _focusVisible: { outline: '2px solid', outlineColor: 'border.focus', outlineOffset: '2px' },
        })}
      >
        {label}
        {open ? <IconChevronUp size={3} /> : <IconChevronDown size={3} />}
      </button>
      </h3>
      {open && (
        <div id={panelId} className={vstack({ alignItems: 'stretch', gap: '500' })}>
          {items.length === 0 ? (
            <p className={css({ textStyle: 'bodyMd', color: 'text.alternate' })}>{emptyMessage}</p>
          ) : (
            items.map(item => <CompletenessItemCard key={item.id} item={item} state={state} />)
          )}
        </div>
      )}
    </div>
  )
}

function SectionDivider() {
  return (
    <div
      className={css({
        w: '100%',
        h: '0',
        borderTopWidth: '100',
        borderTopStyle: 'solid',
        borderTopColor: 'border.base',
      })}
      aria-hidden="true"
    />
  )
}

// ─── Header ───────────────────────────────────────────────────────────────────

function ListingHeader({
  listing,
  detail,
  isPromoted,
  headingRef,
  onPromote,
}: {
  listing: ListingRow | SoldRow
  detail: ListingDetail
  isPromoted: boolean
  headingRef?: React.Ref<HTMLHeadingElement>
  /** Runs the same confirm-modal flow the table's `Promote` link does. */
  onPromote: () => void
}) {
  const statusTag = MLS_STATUS_TAG[detail.mlsStatus]
  // Independent of `isPromoted`: a sold, previously-promoted listing shows
  // this line with a fixed end date ("Jul 8 - Jul 20, 2026") but never the
  // blue tag or CTA below, which `isPromoted` alone gates.
  const showPromotedRange = !!detail.promotedRange && SHOWS_PROMOTION_RANGE[detail.mlsStatus]
  // Sold listings never get the CTA, whether or not they're currently
  // "promoted" by any other measure — there's nothing left to promote.
  const showPromoteCta = !isPromoted && detail.mlsStatus !== 'sold'
  const percent = completenessPercent(detail)
  const belowCompletenessBar = percent < MIN_COMPLETENESS_TO_PROMOTE
  // A sold or off-market listing's time on market is a closed historical
  // fact — it stopped counting the day it left the market — so only an
  // active listing's count should move with the fast-forward clock.
  const isActiveOnMarket = detail.mlsStatus !== 'sold' && detail.mlsStatus !== 'offMarket'
  const daysOnMarket = detail.daysOnMarket + (isActiveOnMarket ? getClockOffsetDays() : 0)

  return (
    <div className={vstack({ alignItems: 'stretch', gap: '500' })}>
      <div className={hstack({ gap: '500', alignItems: 'flex-start' })}>
        <PropertyMedia rowId={listing.id} />
        <div className={vstack({ alignItems: 'stretch', gap: '200', flex: '1', minW: '0' })}>
          {/* Status tags */}
          <div className={hstack({ gap: '200', alignItems: 'center', flexWrap: 'wrap' })}>
            {isPromoted && (
              <Tag dataColor="blue" startIcon={<IconZap size={2} />}>
                Promoted
              </Tag>
            )}
            <Tag dataColor={statusTag.color}>{statusTag.label}</Tag>
            <Tag dataColor="graySubtle" startIcon={<IconCalendar size={2} />}>
              {daysOnMarket} days on market
            </Tag>
          </div>

          {/* Address + primary CTA */}
          <div className={hstack({ gap: '500', alignItems: 'flex-start' })}>
            <h1
              ref={headingRef}
              tabIndex={-1}
              className={css({
                flex: '1',
                minW: '0',
                textStyle: 'headingLg',
                // Figma's Desktop/Heading Lg is weight 600; headingLg resolves to 700.
                fontWeight: 'semibold',
                color: 'text.base',
                _focusVisible: { outline: 'none' },
              })}
            >
              {listing.addressLine1}, {listing.cityStateZip}
            </h1>
            {showPromoteCta && (
              // Mounted only while actually blocked — an always-mounted
              // tooltip would leave every enabled button described by a rule
              // that doesn't apply to it.
              belowCompletenessBar ? (
                <Tooltip
                  body={`Your listing must be at least ${MIN_COMPLETENESS_TO_PROMOTE}% complete to promote.`}
                >
                  <Button
                    styleType="Primary"
                    size="lg"
                    startIcon={<IconZap size={3} />}
                    disabled
                    className={css({ flexShrink: '0', whiteSpace: 'nowrap' })}
                  >
                    Promote listing
                  </Button>
                </Tooltip>
              ) : (
                <Button
                  styleType="Primary"
                  size="lg"
                  startIcon={<IconZap size={3} />}
                  onClick={onPromote}
                  className={css({ flexShrink: '0', whiteSpace: 'nowrap' })}
                >
                  Promote listing
                </Button>
              )
            )}
          </div>

          {/* Price / dates meta row */}
          <div className={hstack({ gap: '300', alignItems: 'center', flexWrap: 'wrap' })}>
            <MetaText>{listing.price}</MetaText>
            <MetaDot />
            <MetaText>Listed: {detail.listedDate}</MetaText>
            {detail.soldDate && (
              <>
                <MetaDot />
                <MetaText>Sold: {detail.soldDate}</MetaText>
              </>
            )}
            {detail.offMarketDate && (
              <>
                <MetaDot />
                <MetaText>Off-market: {detail.offMarketDate}</MetaText>
              </>
            )}
            {showPromotedRange && (
              <>
                <MetaDot />
                <span
                  className={hstack({
                    gap: '100',
                    alignItems: 'center',
                    textStyle: 'bodyMd',
                    color: 'text.alternate',
                    whiteSpace: 'nowrap',
                  })}
                >
                  <IconZap size={2} />
                  Promoted: {detail.promotedRange}
                </span>
              </>
            )}
          </div>

          {/* Agent + external link */}
          <div className={hstack({ gap: '500', alignItems: 'center', flexWrap: 'wrap' })}>
            <div className={hstack({ gap: '300', alignItems: 'center' })}>
              {/* Decorative — the agent's name is the adjacent link's accessible name. */}
              <Avatar size="xs" imgAlt="" />
              <Link
                href="#"
                size="inline"
                underline="default"
                className={css({ textStyle: 'bodySm', fontWeight: 'medium', color: 'text.base' })}
              >
                {listing.agent}
              </Link>
            </div>
            <Link href="#" size="lg" underline="default" endIcon={<IconOpen size={2} />}>
              View on Realtor.com
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}

// ─── Listing details tab ──────────────────────────────────────────────────────

function ListingDetailsTab({ detail }: { detail: ListingDetail }) {
  const recommended = recommendedFor(detail)
  const completed = completedFor(detail)
  const percent = completenessPercent(detail)

  return (
    <div
      className={css({
        bg: 'bg.base',
        borderWidth: '100',
        borderStyle: 'solid',
        borderColor: 'border.base',
        borderRadius: '200',
        p: '800',
      })}
    >
      <div className={vstack({ alignItems: 'stretch', gap: '700' })}>
        {/* Completeness summary */}
        <div className={vstack({ alignItems: 'stretch', gap: '800' })}>
          <div className={hstack({ gap: '700', alignItems: 'flex-start' })}>
            <div className={vstack({ alignItems: 'flex-start', gap: '300', flex: '1', minW: '0' })}>
              <h2 className={css({ textStyle: 'headingMd', fontWeight: 'bold', color: 'text.base' })}>
                Listing completeness
              </h2>
              <p className={css({ textStyle: 'bodyLg', color: 'text.alternate' })}>
                Complete the recommended actions to increase the attention your listing gets from
                buyers.{' '}
                {/*
                  Figma node 6420:55358 — the dotted link opens this tooltip on hover.
                  No href: Haven's Link renders a <button> without one, which is the
                  right element for a trigger that reveals text instead of navigating.
                */}
                <Tooltip
                  placement="right"
                  header="How listing completeness works"
                  body="Listing completeness recommendations are driven by analysis of potential buyer interest in features of successful (sold) listings on Realtor.com."
                >
                  <Link
                    size="inline"
                    underline="dotted"
                    className={css({ textStyle: 'bodyLg', fontWeight: 'medium', color: 'text.alternate' })}
                  >
                    How does this work?
                  </Link>
                </Tooltip>
              </p>
            </div>
            <Button
              styleType="Tertiary"
              size="lg"
              endIcon={<IconOpen size={2} />}
              className={css({ flexShrink: '0', whiteSpace: 'nowrap' })}
            >
              Go to MLS
            </Button>
          </div>

          <div className={vstack({ alignItems: 'stretch', gap: '300' })}>
            <ProgressBar
              value={percent}
              rounded
              // Matches the same 75% bar the "Promote listing" CTA gates on
              // (ListingHeader) — the color and the disabled button should
              // never disagree about whether this listing is eligible.
              barColor={percent < MIN_COMPLETENESS_TO_PROMOTE ? 'red' : 'green'}
              size="lg"
              aria-label={`Listing completeness: ${percent}%`}
            />
            <div className={hstack({ gap: '300', alignItems: 'center' })}>
              <p
                className={css({
                  flex: '1',
                  minW: '0',
                  textStyle: 'bodyLg',
                  fontWeight: 'medium',
                  color: 'text.base',
                })}
              >
                {percent}% complete
              </p>
              <p className={css({ textStyle: 'caption', color: 'text.base', whiteSpace: 'nowrap' })}>
                Changes made in the MLS will take ~15 min to appear
              </p>
            </div>
          </div>
        </div>

        <SectionDivider />

        <CollapsibleSection
          title="Recommended"
          items={recommended}
          state="incomplete"
          emptyMessage="Nothing left to add — this listing is complete."
          defaultOpen
        />

        <SectionDivider />

        {/* Completed always renders collapsed on page entry (Figma annotation). */}
        <CollapsibleSection
          title="Completed"
          items={completed}
          state="complete"
          emptyMessage="No items completed yet."
          defaultOpen={false}
        />
      </div>
    </div>
  )
}

// ─── Screen ───────────────────────────────────────────────────────────────────

export default function ListingDetailScreen({
  listing,
  onBack,
}: {
  listing: ListingRow | SoldRow
  onBack: () => void
}) {
  // Subscribes this screen to the promotion store, so the header and Insights
  // tab re-render when a promotion is launched or the clock is fast-forwarded.
  usePromotionStore()
  const rawDetail = getListingDetail(listing.id)
  const sold = isSoldRow(listing)
  const sessionStartIso = sold ? undefined : promotedStartIsoFor(listing.id)
  // Sold listings never show the blue "Promoted" tag or CTA, whether or not
  // they were promoted at some point while on the market — see ListingHeader.
  // A row promoted this session (src/promotionStore.ts) counts too — the
  // seeded `listing.promotion` is a static mock that can't know that.
  const isPromoted =
    !sold &&
    (listing.promotion.kind === 'promoted' ||
      listing.promotion.kind === 'promotedAddMedia' ||
      !!sessionStartIso)
  // The seed has no promotion range for a listing that's never been promoted,
  // so a session promotion needs its own — "start – Present", same shape as
  // the seeded ones, dated from when it actually happened.
  const detail = sessionStartIso
    ? { ...rawDetail, promotedRange: `${formatShortDate(sessionStartIso)} – Present` }
    : rawDetail
  const fullAddress = `${listing.addressLine1}, ${listing.cityStateZip}`
  // `SoldRow` carries no traffic numbers of its own — see
  // `ListingDetail.soldInsights` for where a sold listing's Insights data
  // actually lives, and src/insightsAdapter.ts for why this branches here
  // rather than in the adapter (avoiding a cycle back into this file).
  const insightsListingRaw = sold
    ? toInsightsListingFromSold(listing.id, detail.soldInsights!)
    : toInsightsListing(listing)
  // Same rule as the table's `effectiveMetrics` (src/ListingsScreen.tsx) —
  // a listing under the completeness bar shows red, falling-behind numbers
  // here too, not just in the table, and the yellow "falling behind" callout
  // below is what actually reacts to that (`isUnderperforming` reads these
  // trend fields directly). An active promotion overrides it: the point of
  // promoting a listing is that it stops looking like this despite the score.
  const insightsListing =
    !sold && !isPromoted && belowCompletenessBar(listing as ListingRow)
      ? {
          ...insightsListingRaw,
          searchAppearancesTrend: -Math.abs(insightsListingRaw.searchAppearancesTrend),
          viewsTrend: -Math.abs(insightsListingRaw.viewsTrend),
        }
      : insightsListingRaw
  const [tab, setTab] = useState('insights')
  const headingRef = useRef<HTMLHeadingElement>(null)
  // The detail page's "Promote listing" button runs the exact same flow as the
  // table's `Promote` link — confirm modal, spend the promotion, success toast —
  // so a promotion launched from either place lands in one store and both
  // surfaces update together.
  const [toastOpen, setToastOpen] = useState(false)
  const singlePromote = useSinglePromote(row => {
    promoteRow(row.id)
    setToastOpen(true)
  })
  // Sold rows never reach a promote control (see `showPromoteCta`), so this is
  // only ever called with the for-sale row this narrows to.
  const requestPromote = () => {
    if (!sold) singlePromote.requestPromote(listing as ListingRow)
  }

  // Opening a listing from a scrolled-down table would otherwise drop the user
  // partway down this page with focus on a link that no longer exists.
  useEffect(() => {
    window.scrollTo(0, 0)
    headingRef.current?.focus()
  }, [listing.id])

  return (
    <div className={vstack({ alignItems: 'stretch', gap: '600', width: '100%', maxW: '1076px' })}>
      <div className={vstack({ alignItems: 'stretch', gap: '600' })}>
        <Breadcrumbs
          aria-label="Breadcrumb"
          items={[{ text: 'All listings', href: '#' }, { text: fullAddress }]}
          LinkComponent={(props: React.ComponentProps<'a'>) => (
            <a
              {...props}
              onClick={event => {
                event.preventDefault()
                onBack()
              }}
            />
          )}
        />

        <ListingHeader
          listing={listing}
          detail={detail}
          isPromoted={isPromoted}
          headingRef={headingRef}
          onPromote={requestPromote}
        />

        <Tabs value={tab} onValueChange={setTab}>
          <Tabs.List>
            <Tabs.Trigger value="insights">Insights</Tabs.Trigger>
            <Tabs.Trigger value="listing-details">Listing details</Tabs.Trigger>
          </Tabs.List>
          <Tabs.Content value="insights" className={css({ mt: '600' })}>
            <div className={vstack({ alignItems: 'stretch', gap: '500' })}>
              <ListingPerformance listing={insightsListing} onPromote={requestPromote} />
              {/* Promoted listings only — the card decides that for itself
                  (returns null with no active campaign) rather than being
                  gated here, so the rule lives next to the data it depends on. */}
              <EmailEngagement listing={insightsListing} />
            </div>
          </Tabs.Content>
          <Tabs.Content value="listing-details" className={css({ mt: '600' })}>
            <ListingDetailsTab detail={detail} />
          </Tabs.Content>
        </Tabs>
      </div>
      {singlePromote.modal}
      <PromotionToast show={toastOpen} onClose={() => setToastOpen(false)} />
    </div>
  )
}
