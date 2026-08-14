// ─── Promotion confirm modal ───────────────────────────────────────────────────
// Figma node 26890:41844 ("Agent Spotlight Listing Promotions" file, Modal -
// Desktop) — the single-promote copy, transcribed verbatim, including the
// trailing space after "off market." in the body — Figma's own text node has it.
//
// The multi-promote flow (`PromoteListingsScreen`, reached from the header's
// "Promote listings" button) reuses this same modal rather than a second
// component — Figma has no separate multi-promote confirm frame in either file
// this prototype was built from, so `count` pluralizes the single-promote copy
// generically instead of guessing at a second, undesigned variant. Flagged here
// as a divergence rather than silently invented.

import { Button, Modal } from '@rdc-npm/rdc-ui-v4'
import { css } from 'styled-system/css'
import { hstack } from 'styled-system/patterns'

export interface PromotionConfirmModalProps {
  open: boolean
  /** How many listings this launch would promote. */
  count: number
  /** The live balance, so the title can't drift from the banner. */
  available: number
  /** `Cancel`, the close X, Escape, and the overlay all land here. */
  onCancel: () => void
  onPromote: () => void
}

export function PromotionConfirmModal({
  open,
  count,
  available,
  onCancel,
  onPromote,
}: PromotionConfirmModalProps) {
  const title = `Apply ${count} of your ${available} available promotions?`
  const body =
    count === 1
      ? 'Your promotion will start shortly and run until the listing is sold or off market.'
      : 'Your promotions will start shortly and run until each listing is sold or off market.'

  return (
    // `md` (728px) matches Figma's dialog width and keeps the title on one line.
    <Modal open={open} onClose={onCancel} size="md">
      <Modal.Header title={title} />
      <Modal.Body>
        <p className={css({ textStyle: 'bodyLg', color: 'text.base' })}>{body}</p>
      </Modal.Body>
      <Modal.Footer>
        <div className={hstack({ gap: '400', alignItems: 'center', justifyContent: 'flex-end' })}>
          {/* Figma draws this as a bordered button, not a text link. */}
          <Button styleType="Tertiary" onClick={onCancel}>
            Cancel
          </Button>
          <Button styleType="Primary" onClick={onPromote}>
            {count === 1 ? 'Promote listing' : `Promote ${count} listings`}
          </Button>
        </div>
      </Modal.Footer>
    </Modal>
  )
}
