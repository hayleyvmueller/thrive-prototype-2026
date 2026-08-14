// ─── Promotion success toast ───────────────────────────────────────────────────
// Figma node 629:42448 ("Spotlight Listings for Teams" file) — the green
// confirmation shown after a promotion is launched. Copy verbatim.

import { Toast } from '@rdc-npm/rdc-ui-v4'

const TOAST_TITLE = 'Promotions created'
const TOAST_BODY = 'Your promotions will start later today.'

export interface PromotionToastProps {
  show: boolean
  onClose: () => void
}

export function PromotionToast({ show, onClose }: PromotionToastProps) {
  // Dismissible per the design (Figma shows the X) and auto-dismissing, the
  // component's default. Radix gives this aria-live and pause-on-hover, so the
  // announcement and read time are handled by the primitive, not a timer here.
  return (
    <Toast show={show} onClose={onClose} status="success" title={TOAST_TITLE}>
      {TOAST_BODY}
    </Toast>
  )
}
