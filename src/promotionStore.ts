// ─── Promotion store ───────────────────────────────────────────────────────────
// The live "available Spotlight promotions" balance, which rows have been
// promoted this session (and when), and the dev fast-forward clock — the facts
// a table row, the banner, the confirm modal, and the Insights chart all have to
// agree on.
//
// A module-level store rather than `useState` in `ListingsScreen`, because the
// balance is displayed in the banner *and* the confirm modal's title
// ("Apply 1 of your 18 available promotions?") — two surfaces that must read the
// same number at the same time. `useSyncExternalStore` is React 18's supported way
// to read an external mutable source without tearing.

import { useSyncExternalStore } from 'react'
import { advanceClock as advanceInsightsClock, today } from './insightsSeries'

const STARTING_BALANCE = 18

let available = STARTING_BALANCE
/** Row id → the ISO date it was promoted on. A `Map`, not a `Set`, because the
 * Insights engine needs that date to compute how far a promotion has ramped. */
const promotedStartIso = new Map<string, string>()

let version = 0
const listeners = new Set<() => void>()

const emit = (): void => {
  version += 1
  listeners.forEach(listener => listener())
}

const subscribe = (listener: () => void): (() => void) => {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

const getSnapshot = (): number => version

/** Re-renders the caller whenever a promotion is launched or the clock is
 * fast-forwarded. Read the data itself with the functions below, during
 * render, so every surface reads the same post-mutation state. */
export function usePromotionStore(): number {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
}

/** Promotions left in the team's balance. Never negative. */
export const availablePromotions = (): number => available

/**
 * `18 available Spotlight promotions` / `1 available Spotlight promotion`.
 * Figma's own mock never spends a promotion, so it only ever shows the plural —
 * now that the balance is live it can reach 1, where the singular noun applies.
 */
export const promotionsAvailableLabel = (count: number = available): string =>
  `${count} available Spotlight promotion${count === 1 ? '' : 's'}`

/**
 * `18 promotions available` — the phrasing the multi-promote screen uses in its
 * blue message and its second card's subtitle, distinct from the banner's
 * `18 available Spotlight promotions`. Same pluralization reasoning.
 */
export const promotionsAvailableShortLabel = (count: number = available): string =>
  `${count} promotion${count === 1 ? '' : 's'} available`

export const isPromotedThisSession = (rowId: string): boolean => promotedStartIso.has(rowId)

/** The date a row was promoted on, or `undefined` if it wasn't (this session). */
export const promotedStartIsoFor = (rowId: string): string | undefined => promotedStartIso.get(rowId)

/** Whether the fast-forward control should be shown at all — it's dev-only
 * chrome with nothing to demonstrate until a promotion exists to fast-forward. */
export const anyPromotedThisSession = (): boolean => promotedStartIso.size > 0

/** Spends one promotion on a row. No-ops past zero or on a row already promoted
 * this session, so a stale click (e.g. a double-submit) can't overspend. */
export function promoteRow(rowId: string): void {
  if (available <= 0 || promotedStartIso.has(rowId)) return
  available -= 1
  promotedStartIso.set(rowId, today())
  emit()
}

/**
 * Launches promotions for every given row id and spends that many from the
 * balance, all dated the same "today" so a multi-promote batch reads as one
 * campaign rather than several launched microseconds apart. Returns how many
 * actually started.
 *
 * Clamped to the balance and de-duplicated against rows already promoted this
 * session — the multi-promote screen's selection is already capped at
 * `available` and excludes promoted rows from its pool, so this is a second
 * line of defence rather than the primary one, same reasoning as `promoteRow`.
 */
export function promoteRows(rowIds: string[]): number {
  const toPromote = rowIds.filter(id => !promotedStartIso.has(id))
  const n = Math.min(toPromote.length, available)
  if (n === 0) return 0
  const startIso = today()
  for (const id of toPromote.slice(0, n)) {
    promotedStartIso.set(id, startIso)
  }
  available -= n
  emit()
  return n
}

/**
 * Advances the prototype's effective "today" by `days` — the dev fast-forward
 * control. Delegates the actual clock to insightsSeries.ts, which is what every
 * chart, tile, and table metric for a promoted listing reads "today" from; this
 * store only re-renders subscribers once it has moved.
 */
export function advanceClock(days: number): void {
  advanceInsightsClock(days)
  emit()
}
