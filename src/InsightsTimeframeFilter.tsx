// ─── Timeframe filter ──────────────────────────────────────────────────────────
// Ported from spotlight-listings-for-teams/src/TimeframeFilter.tsx (Figma
// `11-timeframe-menu.png`) unchanged apart from importing from insightsSeries.
//
// Single-select `FilterDropdown` + `ListBox`: picking an option closes the menu
// and becomes the trigger label. The keyboard wiring is hand-rolled with
// `useListNavigation` because `FilterDropdown` owns open/close and Escape, but
// nothing in the library moves a caret through arbitrary `Menu` children —
// without this the options would be mouse-only (WCAG 2.1.1).

import { useEffect, useMemo } from 'react'
import { FilterDropdown, ListBox, useListNavigation } from '@rdc-npm/rdc-ui-v4'
import { css } from 'styled-system/css'
import { TIMEFRAMES, TIMEFRAME_LABEL, type TimeframeSelection } from './insightsSeries'

const SINCE_PROMOTED_LABEL = 'Since promoted'

function optionLabel(option: TimeframeSelection): string {
  return option === 'since-promoted' ? SINCE_PROMOTED_LABEL : TIMEFRAME_LABEL[option]
}

export interface TimeframeFilterProps {
  value: TimeframeSelection
  onChange: (next: TimeframeSelection) => void
  open: boolean
  onOpenChange: (open: boolean) => void
  /** What this filter scopes, e.g. "Listing performance" — disambiguates its
   * accessible name if a second timeframe filter is ever added to this tab. */
  scopeLabel: string
  /** Offers "Since promoted" as a fourth option — only when the listing this
   * filter scopes is actively promoted, i.e. `daysSincePromotion` is non-null. */
  sincePromoted?: boolean
}

export function TimeframeFilter({
  value,
  onChange,
  open,
  onOpenChange,
  scopeLabel,
  sincePromoted = false,
}: TimeframeFilterProps) {
  const options: readonly TimeframeSelection[] = useMemo(
    () => (sincePromoted ? [...TIMEFRAMES, 'since-promoted' as const] : TIMEFRAMES),
    [sincePromoted],
  )

  const select = (next: TimeframeSelection) => {
    onChange(next)
    onOpenChange(false)
  }

  const {
    activeIndex,
    setActiveIndex,
    handleKeyDown,
    getItemProps,
    activeDescendantId,
    listId,
  } = useListNavigation({
    itemCount: options.length,
    wrap: true,
    onSelect: index => select(options[index]),
  })

  useEffect(() => {
    if (!open) {
      setActiveIndex(-1)
      return
    }
    const frame = requestAnimationFrame(() => {
      document.getElementById(listId)?.focus()
      setActiveIndex(Math.max(0, options.indexOf(value)))
    })
    return () => cancelAnimationFrame(frame)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, listId])

  return (
    <FilterDropdown
      show={open}
      placement="bottom-end"
      onButtonClick={(_e, isVisible) => onOpenChange(!isVisible)}
      onOutsideClick={() => onOpenChange(false)}
    >
      <FilterDropdown.Toggle
        size="sm"
        aria-label={`${scopeLabel} timeframe: ${optionLabel(value)}`}
      >
        {optionLabel(value)}
      </FilterDropdown.Toggle>

      <FilterDropdown.Menu width={200}>
        <ListBox
          id={listId}
          tabIndex={-1}
          aria-label={`${scopeLabel} timeframe`}
          aria-activedescendant={activeDescendantId}
          onKeyDown={handleKeyDown}
          className={css({ _focusVisible: { outline: 'none' } })}
        >
          {options.map((option, index) => (
            <ListBox.SelectableItem
              key={option}
              {...getItemProps(index, { selected: option === value })}
              value={String(option)}
              selected={option === value}
              active={activeIndex === index}
              onClick={() => select(option)}
              onMouseEnter={() => setActiveIndex(index)}
              className={css({ cursor: 'pointer' })}
            >
              {optionLabel(option)}
            </ListBox.SelectableItem>
          ))}
        </ListBox>
      </FilterDropdown.Menu>
    </FilterDropdown>
  )
}
