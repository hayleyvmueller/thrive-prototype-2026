// ─── Promote listings (full-screen) ────────────────────────────────────────────
// The bulk-promotion takeover reached from the "Promote listings" button on the
// Listings page header. Ported from
// spotlight-listings-for-teams/src/PromoteListingsScreen.tsx (that project's Pass
// 4, Flow B), adapted to this project's `ListingRow` / `promotionStore.ts`.
//
// A full-screen page, not a modal: the side nav and the listings table behind it
// are gone, only the global header stays — `Shell` handles that by swapping its
// content slot and hiding the sidebar rather than this component doing it.
//
// Two cards — the selection summary and the selection table — plus a footer bar
// pinned to the viewport bottom.

import React, { useEffect, useMemo, useRef, useState } from 'react'
import {
  Autocomplete,
  Button,
  Card,
  Checkbox,
  InlineMessage,
  InputAddon,
  Pagination,
  Table,
} from '@rdc-npm/rdc-ui-v4'
import { IconMagnifyingGlass, IconSortSm, IconSortDownSm, IconSortUpSm } from '@rdc-npm/rdc-ui-v4/illustrations'
import { css } from 'styled-system/css'
import { hstack, vstack } from 'styled-system/patterns'
import {
  CompletenessCell,
  MetricCell,
  ROWS,
  Thumbnail,
  effectivePromotion,
  formatRealDate,
  liveDaysAgo,
  type ListingRow,
} from './ListingsScreen'
import {
  availablePromotions,
  promoteRows,
  promotionsAvailableShortLabel,
  usePromotionStore,
} from './promotionStore'
import { PromotionConfirmModal } from './PromotionConfirmModal'
import { bareButton } from './buttonReset'

const PAGE_SIZE = 8

const PAGE_TITLE = 'Promote listings'
const SELECTED_CARD_TITLE = 'Selected listings'
const SELECT_CARD_TITLE = 'Select listings for promotion'
const AVAILABLE_BODY = 'Apply to a listing below to get premium placement and increased visibility.'
const SEARCH_PLACEHOLDER = 'Search for a listing'

/**
 * Bottom padding reserved for the sticky action bar, so the last table row can
 * always be scrolled clear of it. `spacing.1200` (72px) is the smallest step on
 * the scale that clears the bar's ~40px button plus its padding and border.
 */
const ACTION_BAR_CLEARANCE = '1200'

// Only never-promoted, eligible listings can be bulk-promoted — the same rule
// the table's own "Promote" link uses (src/ListingsScreen.tsx's
// `effectivePromotion`), so this pool can't offer a listing the main table
// wouldn't. Already-promoted and action-needed rows are excluded from the table
// entirely rather than shown inert, per this project's CLAUDE.md notes on the
// equivalent single-promote gating.
//
// A function, not a module-level constant: `effectivePromotion` reads the live
// promotion-store override (src/promotionStore.ts), so a row promoted in an
// earlier visit to this screen — or from the main table in between — has to
// drop out of the pool on the *next* visit rather than being computed once at
// import time and never revisited.
const eligibleRows = (): ListingRow[] => ROWS.filter(row => effectivePromotion(row).kind === 'promote')

// ─── Sorting ───────────────────────────────────────────────────────────────────

type SortKey = 'listDate' | 'views'
type SortDirection = 'asc' | 'desc'
interface SortState {
  key: SortKey
  direction: SortDirection
}

// `daysAgo` stands in for a real list date here — smaller is more recent, so it
// sorts the same direction a date would.
const SORT_ACCESSORS: Record<SortKey, (row: ListingRow) => number> = {
  listDate: row => -row.daysAgo,
  views: row => row.views,
}

function SortableHeader({
  label,
  sortKey,
  sort,
  onSort,
}: {
  label: string
  sortKey: SortKey
  sort: SortState | null
  onSort: (key: SortKey) => void
}) {
  const active = sort?.key === sortKey
  const Glyph = !active ? IconSortSm : sort.direction === 'asc' ? IconSortUpSm : IconSortDownSm

  return (
    <button
      type="button"
      onClick={() => onSort(sortKey)}
      className={hstack({
        ...bareButton,
        gap: '200',
        alignItems: 'center',
        cursor: 'pointer',
        color: 'text.base',
        textStyle: 'bodySm',
        fontWeight: 'bold',
        borderRadius: '100',
        _focusVisible: { outline: '2px solid', outlineColor: 'border.focus', outlineOffset: '2px' },
      })}
    >
      {label}
      <Glyph size={2} />
      <span className={css({ srOnly: true })}>
        {active
          ? `Sorted ${sort.direction === 'asc' ? 'ascending' : 'descending'}. Activate to reverse the order.`
          : 'Not sorted. Activate to sort by this column.'}
      </span>
    </button>
  )
}

// ─── Selected chip ─────────────────────────────────────────────────────────────

function SelectedChip({ row, onRemove }: { row: ListingRow; onRemove: () => void }) {
  return (
    <div className={hstack({ gap: '300', alignItems: 'flex-start' })}>
      <Thumbnail rowId={row.id} />
      <div className={vstack({ alignItems: 'flex-start', gap: '200' })}>
        <span className={vstack({ alignItems: 'flex-start', gap: '0' })}>
          <span className={css({ textStyle: 'bodySm', color: 'text.base' })}>{row.addressLine1}</span>
          <span className={css({ textStyle: 'bodySm', color: 'text.base' })}>{row.cityStateZip}</span>
        </span>
        {/* The accessible name names the listing — a row of buttons all called
            "Remove" is unusable with a screen reader's element list. */}
        <Button
          styleType="Secondary"
          size="sm"
          onClick={onRemove}
          aria-label={`Remove ${row.addressLine1}, ${row.cityStateZip} from selection`}
        >
          Remove
        </Button>
      </div>
    </div>
  )
}

// ─── Screen ────────────────────────────────────────────────────────────────────

export interface PromoteListingsScreenProps {
  /** `Cancel` — returns to the Listings table without promoting anything. */
  onCancel: () => void
  /** Launches the promotions and returns to the Listings table. */
  onLaunch: (rowIds: string[]) => void
}

export function PromoteListingsScreen({ onCancel, onLaunch }: PromoteListingsScreenProps) {
  usePromotionStore()

  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState<SortState | null>(null)
  const [page, setPage] = useState(1)
  const [confirmOpen, setConfirmOpen] = useState(false)

  const available = availablePromotions()
  // Recomputed every render (not memoized on mount) — `usePromotionStore()`
  // above re-renders this component whenever a promotion lands, and the pool
  // has to drop that row the moment it does.
  const pool = eligibleRows()

  const rows = useMemo(() => {
    let result = pool
    const q = query.trim().toLowerCase()
    if (q) {
      result = result.filter(
        row =>
          row.addressLine1.toLowerCase().includes(q) ||
          row.cityStateZip.toLowerCase().includes(q) ||
          row.agent.toLowerCase().includes(q),
      )
    }
    if (sort) {
      const accessor = SORT_ACCESSORS[sort.key]
      result = [...result].sort((a, b) =>
        sort.direction === 'asc' ? accessor(a) - accessor(b) : accessor(b) - accessor(a),
      )
    }
    return result
  }, [pool, query, sort])

  const pageCount = Math.max(1, Math.ceil(rows.length / PAGE_SIZE))
  const safePage = Math.min(page, pageCount)
  const pageRows = rows.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE)

  // Selection is held as ids and resolved against the pool, so a selected row on
  // page 1 survives paging to page 2 and back, and the chips can render rows
  // that aren't currently visible.
  const selected = useMemo(
    () => selectedIds.map(id => pool.find(row => row.id === id)).filter((r): r is ListingRow => !!r),
    [selectedIds, pool],
  )

  const count = selected.length
  const atCapacity = count >= available
  const exhausted = available === 0

  const toggle = (row: ListingRow, checked: boolean) => {
    setSelectedIds(current => {
      if (!checked) return current.filter(id => id !== row.id)
      if (current.includes(row.id)) return current
      // Hard stop at the balance. The checkbox for an unselected row is already
      // disabled at capacity, so this is a second line of defence.
      if (current.length >= available) return current
      return [...current, row.id]
    })
  }

  const handleSort = (key: SortKey) => {
    setSort(current => {
      if (current?.key !== key) return { key, direction: 'desc' }
      return { key, direction: current.direction === 'desc' ? 'asc' : 'desc' }
    })
    setPage(1)
  }

  const promoteLabel = `Promote ${count} listing${count === 1 ? '' : 's'}`

  /*
    Opening the takeover is a client-side route change with no page load, so
    nothing moves focus on its own: focus stayed on the "Promote listings"
    button, which this view then unmounted, dropping a keyboard user to <body>
    and forcing them to tab from the top of the document to reach the table.
    Focusing the region announces the new page instead.
  */
  const regionRef = useRef<HTMLDivElement | null>(null)
  useEffect(() => {
    regionRef.current?.focus()
  }, [])

  return (
    <div
      ref={regionRef}
      tabIndex={-1}
      aria-labelledby="promote-listings-heading"
      className={vstack({ alignItems: 'stretch', gap: '600', width: '100%', maxW: '1076px', pb: ACTION_BAR_CLEARANCE, outline: 'none' })}
    >
      <h1 id="promote-listings-heading" className={css({ textStyle: 'headingLg', fontWeight: 'semibold', color: 'text.base' })}>
        {PAGE_TITLE}
      </h1>

      {/* ── Card 1: Selected listings ── */}
      <Card styleType="card" bordered spacing="600">
        <Card.Content>
          <div className={vstack({ alignItems: 'stretch', gap: '500' })}>
            <h2 className={css({ textStyle: 'headingSm', color: 'text.base' })}>{SELECTED_CARD_TITLE}</h2>

            {/* At zero remaining the blue message would invite an action that
                can't be taken, so it becomes a warning explaining why. */}
            {exhausted ? (
              <InlineMessage styleType="warning" title="No promotions available">
                You have used all of your Spotlight promotions. Nothing can be promoted until more
                are added to your account.
              </InlineMessage>
            ) : (
              <InlineMessage styleType="info" title={promotionsAvailableShortLabel(available)}>
                {AVAILABLE_BODY}
              </InlineMessage>
            )}

            {/* Chips and Clear all appear only once something is selected. */}
            {count > 0 && (
              <div className={vstack({ alignItems: 'stretch', gap: '400' })}>
                <div className={hstack({ gap: '600', flexWrap: 'wrap', alignItems: 'flex-start' })}>
                  {selected.map(row => (
                    <SelectedChip
                      key={row.id}
                      row={row}
                      onRemove={() => setSelectedIds(current => current.filter(id => id !== row.id))}
                    />
                  ))}
                </div>
                <div className={hstack({ justifyContent: 'flex-end' })}>
                  <Button styleType="Secondary" onClick={() => setSelectedIds([])}>
                    Clear all
                  </Button>
                </div>
              </div>
            )}
          </div>
        </Card.Content>
      </Card>

      {/* ── Card 2: Select listings for promotion ── */}
      <Card styleType="card" bordered spacing="0">
        <div className={vstack({ alignItems: 'stretch', gap: '500', p: '500' })}>
          <div className={vstack({ alignItems: 'flex-start', gap: '100' })}>
            <h2 className={css({ textStyle: 'headingSm', color: 'text.base' })}>{SELECT_CARD_TITLE}</h2>
            <span className={css({ textStyle: 'bodySm', color: 'text.alternate' })}>
              {promotionsAvailableShortLabel(available)}
            </span>
          </div>

          <div className={css({ width: '328px' })}>
            <Autocomplete
              items={pool.map(row => `${row.addressLine1}, ${row.cityStateZip}`)}
              inputValue={query}
              onInputChange={value => {
                setQuery(value)
                setPage(1)
              }}
              label={SEARCH_PLACEHOLDER}
              labelPlacement="infield"
              startAddon={
                <InputAddon position="start">
                  <IconMagnifyingGlass size={2} />
                </InputAddon>
              }
            />
          </div>

          {/* Announced, so a screen reader user hears the selection count and
              the at-capacity state without hunting for the footer. */}
          <span aria-live="polite" aria-atomic="true" className={css({ srOnly: true })}>
            {count} of {available} available promotions selected
            {atCapacity && !exhausted ? '. You have selected all available promotions.' : '.'}
          </span>

          {atCapacity && !exhausted && (
            <InlineMessage styleType="warning" title="All available promotions selected">
              You have selected {available} of {available} available promotions. Remove one to
              choose a different listing.
            </InlineMessage>
          )}
        </div>

        <Table
          lines
          fadeOverflow
          stickyColumn="start"
          containerAriaLabel="Listings eligible for promotion"
          caption={`Listings eligible for promotion — ${rows.length} eligible`}
          className={css({ '& caption': { srOnly: true } })}
        >
          <Table.Header>
            <Table.Row bgColor="secondary">
              <Table.Cell className={css({ width: '56px' })}>
                <span className={css({ srOnly: true })}>Select</span>
              </Table.Cell>
              <Table.Cell className={css({ minWidth: '280px' })}>Property</Table.Cell>
              <Table.Cell
                className={css({ minWidth: '150px' })}
                sortDirection={sort?.key === 'listDate' ? sort.direction : false}
              >
                <SortableHeader label="List date" sortKey="listDate" sort={sort} onSort={handleSort} />
              </Table.Cell>
              <Table.Cell className={css({ minWidth: '150px' })}>Completeness</Table.Cell>
              <Table.Cell className={css({ minWidth: '190px' })}>Search appearances</Table.Cell>
              <Table.Cell
                className={css({ minWidth: '190px' })}
                sortDirection={sort?.key === 'views' ? sort.direction : false}
              >
                <SortableHeader label="Views" sortKey="views" sort={sort} onSort={handleSort} />
              </Table.Cell>
              <Table.Cell className={css({ minWidth: '150px' })}>Agent</Table.Cell>
            </Table.Row>
          </Table.Header>

          <Table.Body>
            {pageRows.map(row => {
              const checked = selectedIds.includes(row.id)
              return (
                <Table.Row key={row.id}>
                  <Table.Cell>
                    <Checkbox
                      checked={checked}
                      // Selecting past the balance is blocked at the control,
                      // so the limit is discoverable before committing to it.
                      disabled={!checked && atCapacity}
                      onChange={(_e, next) => toggle(row, next)}
                      // `aria-label` as a top-level prop, not via `inputProps` —
                      // rdc-ui-v4's Checkbox overwrites `inputProps`'s
                      // `aria-label` with its own (undefined) prop otherwise.
                      aria-label={`Select ${row.addressLine1}, ${row.cityStateZip} for promotion`}
                    />
                  </Table.Cell>

                  <Table.Cell style={{ height: '96px' }}>
                    <div className={hstack({ gap: '400', alignItems: 'center' })}>
                      <Thumbnail rowId={row.id} />
                      {/* Plain text, not links — this is a selection table, and a
                          link out would abandon the in-progress selection. */}
                      <div className={vstack({ alignItems: 'flex-start', gap: '100' })}>
                        <span className={css({ textStyle: 'bodySm', color: 'text.base' })}>{row.addressLine1}</span>
                        <span className={css({ textStyle: 'bodySm', color: 'text.base' })}>{row.cityStateZip}</span>
                        <span className={css({ textStyle: 'bodySm', color: 'text.alternate' })}>{row.price}</span>
                      </div>
                    </div>
                  </Table.Cell>

                  <Table.Cell>
                    <div className={vstack({ alignItems: 'flex-start', gap: '100' })}>
                      <span className={css({ textStyle: 'bodySm', fontWeight: 'medium', color: 'text.base' })}>
                        {formatRealDate(liveDaysAgo(row.daysAgo))}
                      </span>
                      <span className={css({ textStyle: 'bodySm', color: 'text.alternate' })}>
                        {liveDaysAgo(row.daysAgo)} days ago
                      </span>
                    </div>
                  </Table.Cell>

                  <Table.Cell>
                    <CompletenessCell row={row} />
                  </Table.Cell>

                  <Table.Cell>
                    <MetricCell value={row.searchAppearances} trend={row.trend} />
                  </Table.Cell>

                  <Table.Cell>
                    <MetricCell value={row.views} trend={row.viewsTrend} />
                  </Table.Cell>

                  <Table.Cell>
                    <span
                      title={row.agent}
                      className={css({
                        textStyle: 'bodySm',
                        color: 'text.base',
                        display: 'block',
                        maxW: '14ch',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      })}
                    >
                      {row.agent}
                    </span>
                  </Table.Cell>
                </Table.Row>
              )
            })}
          </Table.Body>
        </Table>

        <div className={css({ px: '500', py: '400', borderTopWidth: '100', borderStyle: 'solid', borderColor: 'border.base' })}>
          <Pagination
            asButton
            page={safePage}
            pageCount={pageCount}
            onPageClick={setPage}
            aria-label="Eligible listings pages"
          />
        </div>
      </Card>

      {/* ── Sticky action bar ── */}
      <div
        className={css({
          position: 'fixed',
          left: '0',
          right: '0',
          bottom: '0',
          bg: 'bg.base',
          borderTopWidth: '100',
          borderStyle: 'solid',
          borderColor: 'border.base',
          px: '700',
          py: '400',
          zIndex: 'navbar.fixed',
        })}
      >
        <div className={hstack({ justifyContent: 'flex-end', gap: '400', alignItems: 'center' })}>
          <Button styleType="Secondary" onClick={onCancel}>
            Cancel
          </Button>
          <Button styleType="Primary" disabled={count === 0} onClick={() => setConfirmOpen(true)}>
            {promoteLabel}
          </Button>
        </div>
      </div>

      <PromotionConfirmModal
        open={confirmOpen}
        count={count}
        available={available}
        onCancel={() => setConfirmOpen(false)}
        onPromote={() => {
          setConfirmOpen(false)
          promoteRows(selected.map(row => row.id))
          onLaunch(selected.map(row => row.id))
        }}
      />
    </div>
  )
}
