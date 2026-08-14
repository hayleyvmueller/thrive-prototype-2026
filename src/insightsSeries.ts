// ─── Insights per-day performance series ───────────────────────────────────────
// Ported from spotlight-listings-for-teams/src/listingSeries.ts (Figma node
// 7430-96397, "Updated Experience Based on Data Constraints") and adapted to this
// project's own `ListingRow` shape via `toInsightsListing` below, instead of that
// prototype's separate `Listing` catalogue — this project already has its own
// row data (`src/ListingsScreen.tsx`) and detail data (`src/ListingDetailScreen.tsx`),
// so the adapter reads those rather than duplicating a second data model.
//
// Two properties carried over unchanged, because they're what make the chart
// trustworthy rather than decorative:
//
// 1. **Deterministic.** Every value comes from a seeded PRNG keyed on the listing
//    id and the metric name — no `Math.random()`, nothing generated at render
//    time. A re-render or a second visit produces byte-identical numbers.
// 2. **Reconciled with the Listings table.** `searchAppearances` / `views` and
//    their trend percentages are the table's own numbers, defined as the last 7
//    days — the series is fitted to them, not the other way round. The 30/60 day
//    windows extend backwards and their trend attenuates, but the *sign* never
//    flips: a row trending down on the table can't show an up-trending chart.

// ─── Minimal listing shape this engine needs ───────────────────────────────────

export type InsightsPromotionStatus =
  | { kind: 'never-promoted' }
  | { kind: 'action-needed' }
  | { kind: 'promoted'; startIso: string; endIso?: string }
  | { kind: 'promoted-no-media'; startIso: string }
  | { kind: 'unavailable' }
  // Sold-tab variants. Retrospective — the promotion (if any) already ran its
  // course, so it carries a definite `endIso` rather than an open-ended one.
  | { kind: 'sold-promoted'; startIso: string; endIso: string }
  | { kind: 'sold-never-promoted' }

export interface InsightsListing {
  id: string
  promotionStatus: InsightsPromotionStatus
  searchAppearances: number
  searchAppearancesTrend: number
  views: number
  viewsTrend: number
  /** Set for a sold listing — anchors `windowEndIso` at the sale date instead
   * of "today", since a sold listing stops collecting new data. */
  soldDateIso?: string
  /** Set for a sold listing — the day it was first listed, so a "For sale
   * window" option can cover the listing's whole time on market rather than
   * only the (shorter) promotion window. */
  listedDateIso?: string
}

/**
 * This project's "today" for series generation — Aug 7, 2026, the same anchor
 * `SEED_TODAY_ISO` used in spotlight-listings-for-teams and consistent with
 * this project's own 2026-dated seed data.
 *
 * `clockOffsetDays` is mutable, moved only by the dev fast-forward control
 * (src/promotionStore.ts's `advanceClock`) so a just-promoted listing's chart
 * can show a lift without waiting for real time to pass. `today()` is a
 * function rather than a constant for exactly that reason — capturing it once
 * would freeze the clock at import time and opt every call site out of
 * fast-forwarding.
 */
const BASE_TODAY_ISO = '2026-08-07'
let clockOffsetDays = 0

/** Advances (or rewinds) this module's notion of "today". Dev control only —
 * see src/promotionStore.ts, the only caller. */
export const advanceClock = (days: number): void => {
  clockOffsetDays = Math.max(0, clockOffsetDays + days)
}

export const getClockOffsetDays = (): number => clockOffsetDays

export const today = (): string => addDays(BASE_TODAY_ISO, clockOffsetDays)

export const isActivelyPromoted = (listing: InsightsListing): boolean =>
  listing.promotionStatus.kind === 'promoted' ||
  listing.promotionStatus.kind === 'promoted-no-media'

export interface PromotionWindow {
  startIso: string
  endIso: string | null
}

export const promotionWindowFor = (listing: InsightsListing): PromotionWindow | null => {
  const status = listing.promotionStatus
  if (status.kind === 'promoted') {
    return { startIso: status.startIso, endIso: status.endIso ?? null }
  }
  if (status.kind === 'promoted-no-media') {
    return { startIso: status.startIso, endIso: null }
  }
  if (status.kind === 'sold-promoted') {
    return { startIso: status.startIso, endIso: status.endIso }
  }
  return null
}

// ─── Date helpers ───────────────────────────────────────────────────────────────

const MS_PER_DAY = 86_400_000

const parseIso = (iso: string): Date => {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d)
}

const toIso = (date: Date): string =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(
    date.getDate(),
  ).padStart(2, '0')}`

const addDays = (iso: string, days: number): string => {
  const d = parseIso(iso)
  d.setDate(d.getDate() + days)
  return toIso(d)
}

export const daysBetween = (fromIso: string, toIsoStr: string): number =>
  Math.round((parseIso(toIsoStr).getTime() - parseIso(fromIso).getTime()) / MS_PER_DAY)

const windowEndIso = (listing: InsightsListing): string => listing.soldDateIso ?? today()

/** `Jul 8` — for the "Promotion window (Jul 8 - Jul 20, 2026)" label. */
export const formatShortDate = (iso: string): string =>
  parseIso(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })

/** `Jul 20, 2026` — the same label's end date, which always carries the year. */
const formatLongDate = (iso: string): string =>
  parseIso(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })

/**
 * "Promotion window (Jul 8 - Jul 20, 2026)" — replaces the "Last N days"
 * timeframe control for a sold, previously-promoted listing (Figma node
 * 7570:50970). There's no "today" to count back from once a listing is sold,
 * so the control names the actual promotion span instead of a rolling window.
 */
export const formatPromotionWindowLabel = (window: PromotionWindow): string =>
  `Promotion window (${formatShortDate(window.startIso)} - ${formatLongDate(window.endIso ?? window.startIso)})`

/**
 * "For sale window (Jun 20 - Jul 20, 2026)" — the second option alongside
 * "Promotion window" on a sold, previously-promoted listing: the promotion
 * window is usually shorter than the listing's whole time on market, so this
 * covers list date through sale date instead of just the campaign.
 */
export const formatForSaleWindowLabel = (listedIso: string, soldIso: string): string =>
  `For sale window (${formatShortDate(listedIso)} - ${formatLongDate(soldIso)})`

/**
 * The smallest of the three engine windows that fully contains a promotion
 * window ending at `endIso` — so the chart's plotted range covers the whole
 * promotion rather than clipping its start. Falls back to 60 if the promotion
 * itself somehow runs longer (the engine's own ceiling).
 */
export const timeframeCovering = (window: PromotionWindow, todayIso: string): Timeframe => {
  const spanDays = daysBetween(window.startIso, window.endIso ?? todayIso) + 1
  return TIMEFRAMES.find(t => t >= spanDays) ?? 60
}

/**
 * The promotion's own exact length in days — unlike `timeframeCovering`,
 * this doesn't round up to the next 7/30/60 preset. "Promotion window" on a
 * sold, previously-promoted listing should start exactly on the day the
 * campaign started, not some number of padding days earlier just because
 * that's where the nearest preset happens to land.
 */
export const exactWindowSpan = (window: PromotionWindow, todayIso: string): number =>
  Math.min(MAX_WINDOW, daysBetween(window.startIso, window.endIso ?? todayIso) + 1)

// ─── Public metric/timeframe vocabulary ────────────────────────────────────────

export type MetricKey = 'searchAppearances' | 'views' | 'saves' | 'shares'
export type Timeframe = 7 | 30 | 60

export const METRIC_LABEL: Record<MetricKey, string> = {
  searchAppearances: 'Search appearances',
  views: 'Views',
  saves: 'Saves',
  shares: 'Shares',
}

export const METRIC_ORDER: readonly MetricKey[] = [
  'searchAppearances',
  'views',
  'saves',
  'shares',
] as const

export const TIMEFRAMES: readonly Timeframe[] = [7, 30, 60] as const

export const TIMEFRAME_LABEL: Record<Timeframe, string> = {
  7: 'Last 7 days',
  30: 'Last 30 days',
  // Not "Last 60 days" — 60 is MAX_WINDOW, the engine's own ceiling on how far
  // back it generates any data at all, so there's nothing beyond this window
  // to have missed. "All time" says that honestly instead of implying a
  // rolling 60-day slice of a longer history the engine doesn't actually have.
  60: 'All time',
}

/**
 * A window label for any day count, not just the three fixed presets —
 * `"Since promoted"` resolves to an arbitrary number of days (however long
 * the promotion has actually run), so callers that display *what window
 * they're showing* (the chart's aria-label, the metric tiles, the callout)
 * need a label for numbers `TIMEFRAME_LABEL` doesn't have a fixed entry for.
 */
export const windowLabel = (days: number): string =>
  TIMEFRAME_LABEL[days as Timeframe] ?? `Last ${days} days`

/**
 * The "over the last 7 days" / "over all time" phrase used inline in running
 * copy (chart aria-labels, metric-tile screen-reader text, the callout, the
 * email card). Kept separate from `windowLabel` because "All time" needs
 * different grammar — "over the all time" doesn't read as English — while
 * every other window takes "over the " + the label lowercased.
 */
export const overWindowPhrase = (days: number): string =>
  days === 60 ? 'over all time' : `over the ${windowLabel(days).toLowerCase()}`

/**
 * How many days of data a "Since promoted" window covers — the promotion's
 * own length, clamped to what the engine can actually plot (`MAX_WINDOW`).
 * `null` when the listing isn't actively promoted, since there's no
 * promotion to measure from; callers use that to decide whether to offer the
 * option at all.
 */
export function daysSincePromotion(listing: InsightsListing): number | null {
  if (!isActivelyPromoted(listing)) return null
  const window = promotionWindowFor(listing)
  if (!window) return null
  return Math.min(MAX_WINDOW, daysBetween(window.startIso, today()) + 1)
}

/** What the timeframe filter can be set to — the three fixed presets, or the
 * dynamic "Since promoted" option (only offered when `daysSincePromotion`
 * returns non-null). */
export type TimeframeSelection = Timeframe | 'since-promoted'

/** The plain day count a `TimeframeSelection` resolves to, for feeding the
 * engine functions above. `sincePromotedDays` is the caller's own
 * `daysSincePromotion(listing)` result — threaded through rather than
 * recomputed here so a listing with no active promotion can't select
 * "since-promoted" in the first place and hit the `?? 7` fallback for real. */
export const resolveTimeframe = (
  selection: TimeframeSelection,
  sincePromotedDays: number | null,
): number => (selection === 'since-promoted' ? sincePromotedDays ?? 7 : selection)

export interface ListingSeries {
  metric: MetricKey
  /** A plain day count, not just the three presets — "Since promoted" windows
   * to however many days the promotion has actually run. */
  timeframe: number
  labels: string[]
  isoDates: string[]
  yours: number[]
  similar: number[]
  yoursTotal: number
  similarTotal: number
  trendPercent: number
  promotionStartIndex: number | null
}

export interface MetricSummary {
  metric: MetricKey
  total: number
  trendPercent: number
}

// ─── Seeded pseudo-randomness ──────────────────────────────────────────────────

function hashSeed(key: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < key.length; i += 1) {
    h ^= key.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return h >>> 0
}

function makeRandom(key: string): () => number {
  let a = hashSeed(key)
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// ─── Shape of the base 60-day series ───────────────────────────────────────────

const MAX_WINDOW = 60

const PROMOTION_RAMP = [1, 1.28, 1.52, 1.7] as const
const PROMOTION_PLATEAU = 1.7

/**
 * Saves and Shares are downstream of a buyer already engaging with the
 * listing (they've seen it, maybe viewed it, and only *then* save or share
 * it) — Spotlight buys placement, not intent, so it moves the top of that
 * funnel (Search appearances, Views) far more than the bottom. Capped at a
 * 4% lift rather than the 70% the other two metrics get.
 */
const PASSIVE_PROMOTION_RAMP = [1, 1.015, 1.03, 1.04] as const
const PASSIVE_PROMOTION_PLATEAU = 1.04

const PROMOTION_RAMP_BY_METRIC: Record<MetricKey, { ramp: readonly number[]; plateau: number }> = {
  searchAppearances: { ramp: PROMOTION_RAMP, plateau: PROMOTION_PLATEAU },
  views: { ramp: PROMOTION_RAMP, plateau: PROMOTION_PLATEAU },
  saves: { ramp: PASSIVE_PROMOTION_RAMP, plateau: PASSIVE_PROMOTION_PLATEAU },
  shares: { ramp: PASSIVE_PROMOTION_RAMP, plateau: PASSIVE_PROMOTION_PLATEAU },
}

/**
 * How much a promotion has lifted a listing's Search appearances or Views by
 * `daysElapsed` days in, on the same curve `baseShape` uses for the chart.
 * Exported for the Listings table's Search appearances / Views columns
 * (src/ListingsScreen.tsx's `effectiveMetrics`) — those columns can't read a
 * lift off `getSeriesForListing` at a 7-day window the normal way, because
 * that window's total is *pinned* to exactly the table's static seed by
 * design (see `getSeriesForListing`'s `yoursTotal` for why — it's what keeps
 * an un-promoted row's 7-day figure matching the table). A just-promoted row
 * needs its total to actually move, so the table applies this multiplier
 * directly instead of asking for a series. Saves/Shares aren't table
 * columns, so they have no equivalent call site — `baseShape` below reads
 * their (much smaller) ramp straight from `PROMOTION_RAMP_BY_METRIC`.
 */
export function promotionLiftMultiplier(daysElapsed: number): number {
  if (daysElapsed <= 0) return PROMOTION_RAMP[0]
  return PROMOTION_RAMP[daysElapsed] ?? PROMOTION_PLATEAU
}

// Piecewise-linear across the three preset points, so a "Since promoted"
// window of any length in between (or a full 60) still gets a sensible
// in-between attenuation rather than an undefined lookup.
function trendAttenuation(days: number): number {
  if (days <= 7) return 1
  if (days <= 30) return 1 + (0.85 - 1) * ((days - 7) / (30 - 7))
  if (days <= 60) return 0.85 + (0.72 - 0.85) * ((days - 30) / (60 - 30))
  return 0.72
}

function baseTotals(listing: InsightsListing, metric: MetricKey): { total: number; trend: number } {
  switch (metric) {
    case 'searchAppearances':
      return { total: listing.searchAppearances, trend: listing.searchAppearancesTrend }
    case 'views':
      return { total: listing.views, trend: listing.viewsTrend }
    case 'saves':
    case 'shares': {
      const rand = makeRandom(`${listing.id}|${metric}|ratio`)
      const ratio = metric === 'saves' ? 0.1 + rand() * 0.07 : 0.028 + rand() * 0.026
      const floor = metric === 'saves' ? 24 : 14
      const total = Math.max(floor, Math.round(listing.views * ratio))

      // Saves/Shares are downstream of a buyer already engaging with the
      // listing (they've seen it, maybe viewed it, and only *then* save or
      // share it) — Spotlight buys placement, not intent, so it barely moves
      // these two even while Search appearances/Views jump a lot. Without this
      // branch, the magnitude below was scaled off `viewsTrend`, which is
      // itself inflated by the promotion lift — so a promoted listing's
      // Saves/Shares trend would inherit that same inflation despite the
      // funnel logic saying it shouldn't.
      if (isActivelyPromoted(listing)) {
        const passiveMagnitude = Math.max(1, Math.round(1 + rand() * 3))
        return { total, trend: listing.viewsTrend >= 0 ? passiveMagnitude : -passiveMagnitude }
      }

      const magnitude = Math.max(1, Math.round(Math.abs(listing.viewsTrend) * (0.7 + rand() * 0.6)))
      return {
        total,
        trend: listing.viewsTrend >= 0 ? magnitude : -magnitude,
      }
    }
  }
}

function fitToTotal(weights: number[], target: number): number[] {
  const weightSum = weights.reduce((a, b) => a + b, 0)
  if (weightSum <= 0 || weights.length === 0) return weights.map(() => 0)

  const scaled = weights.map(w => (w / weightSum) * target)
  const floors = scaled.map(v => Math.floor(v))
  let remainder = target - floors.reduce((a, b) => a + b, 0)

  const byFraction = scaled
    .map((v, i) => ({ i, frac: v - Math.floor(v) }))
    .sort((a, b) => b.frac - a.frac)

  const out = [...floors]
  let cursor = 0
  while (remainder > 0 && byFraction.length > 0) {
    out[byFraction[cursor % byFraction.length].i] += 1
    remainder -= 1
    cursor += 1
  }
  cursor = byFraction.length - 1
  while (remainder < 0 && cursor >= 0) {
    const idx = byFraction[cursor].i
    if (out[idx] > 0) {
      out[idx] -= 1
      remainder += 1
    }
    cursor -= 1
  }
  return out
}

interface BaseShape {
  yours: number[]
  similar: number[]
  promotionStartIndex: number | null
}

const shapeCache = new Map<string, BaseShape>()

function cacheKeyFor(listing: InsightsListing, suffix: string): string {
  const promotion = promotionWindowFor(listing)
  const window = promotion ? `${promotion.startIso}>${promotion.endIso ?? ''}` : 'none'
  // The clock offset is part of the key, not just the promotion window: an
  // ongoing promotion (`endIso` null) has a window string that never changes,
  // but `windowEndIso` still reads live from `today()` — without the offset
  // here, fast-forwarding would keep serving the pre-fast-forward shape.
  return `${listing.id}|${suffix}|${window}|${getClockOffsetDays()}`
}

function baseShape(listing: InsightsListing, metric: MetricKey): BaseShape {
  const cacheKey = cacheKeyFor(listing, metric)
  const cached = shapeCache.get(cacheKey)
  if (cached) return cached

  const rand = makeRandom(`${listing.id}|${metric}`)
  const endIso = windowEndIso(listing)

  const promotion = promotionWindowFor(listing)
  let promotionStartIndex: number | null = null
  if (promotion) {
    const offsetFromEnd = daysBetween(promotion.startIso, endIso)
    const index = MAX_WINDOW - 1 - offsetFromEnd
    if (index >= 0 && index <= MAX_WINDOW - 1) promotionStartIndex = index
  }

  const yours: number[] = []
  const similar: number[] = []

  for (let i = 0; i < MAX_WINDOW; i += 1) {
    const iso = addDays(endIso, -(MAX_WINDOW - 1 - i))
    const dayOfWeek = parseIso(iso).getDay()

    const weekly = dayOfWeek === 0 || dayOfWeek === 6 ? 1.16 : dayOfWeek === 3 ? 0.94 : 1
    const drift = 1 + Math.sin((i / MAX_WINDOW) * Math.PI * 1.5) * 0.06

    const yoursNoise = 0.86 + rand() * 0.28
    const similarNoise = 0.9 + rand() * 0.2

    let lift = 1
    if (promotionStartIndex !== null && i >= promotionStartIndex) {
      const daysSinceStart = i - promotionStartIndex
      const { ramp, plateau } = PROMOTION_RAMP_BY_METRIC[metric]
      lift = ramp[daysSinceStart] ?? plateau
    }

    yours.push(weekly * drift * yoursNoise * lift)
    similar.push(weekly * drift * similarNoise)
  }

  const shape: BaseShape = { yours, similar, promotionStartIndex }
  shapeCache.set(cacheKey, shape)
  return shape
}

// ─── Public API ────────────────────────────────────────────────────────────────

const RECONCILED_METRICS: readonly MetricKey[] = ['searchAppearances', 'views'] as const

function targetTrend(listing: InsightsListing, metric: MetricKey, timeframe: number): number {
  const { trend } = baseTotals(listing, metric)
  if (timeframe === 7) return trend
  const magnitude = Math.max(1, Math.round(Math.abs(trend) * trendAttenuation(timeframe)))
  return trend >= 0 ? magnitude : -magnitude
}

export function getMetricSummaries(listing: InsightsListing, timeframe: number): MetricSummary[] {
  return METRIC_ORDER.map(metric => {
    const series = getSeriesForListing(listing, metric, timeframe)
    return { metric, total: series.yoursTotal, trendPercent: series.trendPercent }
  })
}

export function getSeriesForListing(
  listing: InsightsListing,
  metric: MetricKey,
  timeframe: number,
): ListingSeries {
  const shape = baseShape(listing, metric)
  const start = MAX_WINDOW - timeframe

  const yoursWeights = shape.yours.slice(start)
  const similarWeights = shape.similar.slice(start)

  const { total: sevenDayTotal } = baseTotals(listing, metric)

  const sevenDayWeight = shape.yours.slice(MAX_WINDOW - 7).reduce((a, b) => a + b, 0)
  const windowWeight = yoursWeights.reduce((a, b) => a + b, 0)
  const yoursTotal =
    timeframe === 7
      ? sevenDayTotal
      : Math.max(1, Math.round((sevenDayTotal / sevenDayWeight) * windowWeight))

  const trendTarget = targetTrend(listing, metric, timeframe)
  const similarTotal = Math.max(1, Math.round(yoursTotal / (1 + trendTarget / 100)))

  const yours = fitToTotal(yoursWeights, yoursTotal)
  const similar = fitToTotal(similarWeights, similarTotal)

  const fittedYours = yours.reduce((a, b) => a + b, 0)
  const fittedSimilar = similar.reduce((a, b) => a + b, 0)

  const trendPercent =
    fittedSimilar === 0
      ? trendTarget
      : Math.round(((fittedYours - fittedSimilar) / fittedSimilar) * 100)

  if (
    timeframe === 7 &&
    RECONCILED_METRICS.includes(metric) &&
    (fittedYours !== sevenDayTotal || trendPercent !== trendTarget)
  ) {
    // eslint-disable-next-line no-console
    console.error(
      `[insightsSeries] ${listing.id} ${metric} 7d drifted from the table: ` +
        `total ${fittedYours} vs ${sevenDayTotal}, trend ${trendPercent}% vs ${trendTarget}%`,
    )
  }

  const endIso = windowEndIso(listing)
  const isoDates = Array.from({ length: timeframe }, (_, i) =>
    addDays(endIso, -(timeframe - 1 - i)),
  )
  const labels = isoDates.map(iso => {
    const d = parseIso(iso)
    return `${d.getMonth() + 1}/${d.getDate()}`
  })

  // Clamped to the window's left edge when the promotion started exactly one
  // day before it, rather than dropped: without this, a promotion that's
  // exactly `timeframe` days old — precisely what the dev fast-forward control
  // (src/promotionStore.ts's `advanceClock`) produces on its first click,
  // since it jumps by 7 and the default view is 7 days — has its start fall
  // one index short of `start` and the marker vanishes on the very interaction
  // meant to demonstrate it. A promotion that started further back than that
  // still correctly shows no marker; only the one-day boundary case clamps.
  const promotionStartIndex =
    shape.promotionStartIndex === null
      ? null
      : shape.promotionStartIndex >= start
        ? shape.promotionStartIndex - start
        : shape.promotionStartIndex === start - 1
          ? 0
          : null

  return {
    metric,
    timeframe,
    labels,
    isoDates,
    yours,
    similar,
    yoursTotal: fittedYours,
    similarTotal: fittedSimilar,
    trendPercent,
    promotionStartIndex,
  }
}

export function isUnderperforming(
  listing: InsightsListing,
  metric: MetricKey,
  timeframe: number,
): boolean {
  return getSeriesForListing(listing, metric, timeframe).trendPercent < 0
}

export function abbreviateCount(value: number): string {
  if (value < 1000) return String(value)
  const thousands = value / 1000
  return `${thousands >= 10 ? Math.round(thousands) : Math.round(thousands * 10) / 10}k`
}

// ─── Spotlight email engagement ────────────────────────────────────────────────
// Ported from spotlight-listings-for-teams/src/listingSeries.ts's email section.
// The second Insights card — only promoted listings have a Spotlight email
// campaign, so this is the only part of the engine that can legitimately return
// nothing. **Open rate is never stored** — it's computed from the two integers
// displayed beside it, so the card can't show numbers that don't divide out.

const EMAIL_OPEN_RATE_BAND = { min: 0.14, max: 0.22 } as const

/** Anchored on Figma's example: 3.1k search appearances ≈ 5.1k delivered over
 * the same 7 days, i.e. ~1.6x. Seeded per listing across a band around that. */
const EMAIL_PER_SEARCH_APPEARANCE = { min: 1.3, max: 1.9 } as const

/** A longer span's average open rate erodes slightly — the launch send goes to
 * a fresh list and opens best; later sends hit buyers who've already seen it. */
const openRateDrift = (coveredDays: number): number => {
  const span = Math.min(Math.max(coveredDays, 7), MAX_WINDOW)
  return 1 - 0.1 * ((span - 7) / (MAX_WINDOW - 7))
}

/** Daily send volume decays after launch: ~2.4x the baseline on day 0, settling
 * toward 1.0 over about a fortnight. */
const emailDecay = (daysSinceLaunch: number): number => 1 + 1.4 * Math.exp(-daysSinceLaunch / 4)

export interface EmailEngagement {
  timeframe: number
  sendingDays: number
  delivered: number
  opened: number
  openRatePercent: number
  dailyReach: number
}

/** Rounds a daily-reach figure to something a person would actually say out
 * loud — Figma's copy reads `~800 buyers daily`, not `~847`. */
function roundReach(value: number): number {
  if (value >= 1000) return Math.round(value / 100) * 100
  return Math.max(50, Math.round(value / 50) * 50)
}

const emailDailyCache = new Map<string, number[]>()

function emailDailySeries(listing: InsightsListing): number[] {
  const cacheKey = cacheKeyFor(listing, 'email')
  const cached = emailDailyCache.get(cacheKey)
  if (cached) return cached

  const promotion = promotionWindowFor(listing)
  if (!promotion) {
    emailDailyCache.set(cacheKey, [])
    return []
  }

  const endIso = windowEndIso(listing)
  const promotedDays = daysBetween(promotion.startIso, endIso) + 1

  const rand = makeRandom(`${listing.id}|email`)
  const perAppearance =
    EMAIL_PER_SEARCH_APPEARANCE.min +
    rand() * (EMAIL_PER_SEARCH_APPEARANCE.max - EMAIL_PER_SEARCH_APPEARANCE.min)
  const dailyBase = (listing.searchAppearances / 7) * perAppearance

  const series: number[] = []
  for (let day = 0; day < promotedDays; day += 1) {
    const iso = addDays(promotion.startIso, day)
    const dayOfWeek = parseIso(iso).getDay()
    const weekly = dayOfWeek === 0 || dayOfWeek === 6 ? 0.82 : 1.04
    const noise = 0.9 + rand() * 0.2
    series.push(Math.max(1, Math.round(dailyBase * emailDecay(day) * weekly * noise)))
  }

  emailDailyCache.set(cacheKey, series)
  return series
}

/**
 * Spotlight email engagement for a listing and window, or `null` if the listing
 * has no active campaign — never zeroes, so a caller can't accidentally render
 * an empty campaign card.
 *
 * **The window is clamped to the promotion's own length.** A listing promoted
 * four days ago has four days of email activity whether you ask for 7, 30, or
 * 60 — the two longer options can return identical numbers for a short
 * campaign.
 */
export function getEmailEngagement(
  listing: InsightsListing,
  timeframe: number,
): EmailEngagement | null {
  if (!isActivelyPromoted(listing)) return null

  const daily = emailDailySeries(listing)
  if (daily.length === 0) return null

  const sendingDays = Math.min(timeframe, daily.length)
  const inWindow = daily.slice(daily.length - sendingDays)
  const delivered = inWindow.reduce((a, b) => a + b, 0)

  const rand = makeRandom(`${listing.id}|email|open`)
  const baseRate =
    EMAIL_OPEN_RATE_BAND.min + rand() * (EMAIL_OPEN_RATE_BAND.max - EMAIL_OPEN_RATE_BAND.min)
  const opened = Math.max(1, Math.round(delivered * baseRate * openRateDrift(sendingDays)))

  return {
    timeframe,
    sendingDays,
    delivered,
    opened,
    openRatePercent: Math.round((opened / delivered) * 100),
    dailyReach: roundReach(delivered / sendingDays),
  }
}
