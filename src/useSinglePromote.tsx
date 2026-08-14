// ─── Single promote ────────────────────────────────────────────────────────────
// The confirm modal reached from a row's `Promote` link. A hook plus its modal,
// rather than a component, so the trigger link, the pending-row state, and the
// focus restore live in one place.

import { useRef, useState } from 'react'
import type { ListingRow } from './ListingsScreen'
import { availablePromotions } from './promotionStore'
import { PromotionConfirmModal } from './PromotionConfirmModal'

export interface SinglePromote {
  /** Opens the confirm modal for one row. Wire to the `Promote` link's onClick. */
  requestPromote: (row: ListingRow) => void
  /** Render once per screen. */
  modal: React.ReactNode
}

/** @param onConfirm Spends the promotion and shows the toast. */
export function useSinglePromote(onConfirm: (row: ListingRow) => void): SinglePromote {
  const [pending, setPending] = useState<ListingRow | null>(null)
  const triggerRef = useRef<HTMLElement | null>(null)

  /*
    rdc-ui-v4's Modal is built on Radix, which restores focus to the trigger by
    reading an element it captures through a forwarded ref — but rdc-ui-v4 passes
    `ref` as a plain prop (the React 19 convention), and under this project's
    React 18 that prop is swallowed. The restore target is never recorded, so
    focus falls to <body> and a keyboard user restarts at the top of the page.
    Workaround: capture the trigger on open, refocus it deferred on close.
  */
  const capture = () => {
    triggerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
  }

  const restore = () => {
    const trigger = triggerRef.current
    triggerRef.current = null
    requestAnimationFrame(() => trigger?.focus())
  }

  const requestPromote = (row: ListingRow) => {
    capture()
    setPending(row)
  }

  const cancel = () => {
    setPending(null)
    restore()
  }

  const confirm = () => {
    const row = pending
    setPending(null)
    if (row) onConfirm(row)
    // The row's `Promote` link is about to be replaced by `Promoted`, so the
    // refocus target is gone by the time this runs. That's correct here, not a
    // bug to fix — the toast announces the result, and there's no longer a
    // Promote control to return to.
    restore()
  }

  return {
    requestPromote,
    modal: (
      <PromotionConfirmModal
        open={pending !== null}
        count={1}
        available={availablePromotions()}
        onCancel={cancel}
        onPromote={confirm}
      />
    ),
  }
}
