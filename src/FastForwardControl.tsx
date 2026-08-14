// ─── Dev fast-forward control ───────────────────────────────────────────────────
// Advances the prototype's effective "today" by 7 days so a just-promoted
// listing's Search appearances / Views can show the lift a real campaign would
// only produce after time actually passed. Bottom-left, small, and deliberately
// outside the design system — this is the one control in the prototype that
// exists to demonstrate data changing, not to be part of the product.
//
// One-time use: it only appears once there's a promotion to fast-forward, and
// once clicked it plays a brief "fast forwarding" overlay and then disappears
// for the rest of the session — this is a single demonstration of the lift,
// not a repeatable dev clock.

import { useState } from 'react'
import { advanceClock, anyPromotedThisSession, usePromotionStore } from './promotionStore'
import { css } from 'styled-system/css'

const ANIMATION_MS = 900

type Phase = 'idle' | 'animating' | 'gone'

export function FastForwardControl() {
  usePromotionStore()
  const [phase, setPhase] = useState<Phase>('idle')

  if (!anyPromotedThisSession() || phase === 'gone') return null

  const handleClick = () => {
    setPhase('animating')
    // Advances immediately, so the numbers are already the post-fast-forward
    // ones by the time the overlay clears — the overlay dramatizes the jump
    // that already happened rather than delaying it.
    advanceClock(7)
    setTimeout(() => setPhase('gone'), ANIMATION_MS)
  }

  return (
    <>
      {phase === 'idle' && (
        <button
          type="button"
          onClick={handleClick}
          title="Prototype only — fast-forward 7 days"
          className={css({
            position: 'fixed',
            left: '500',
            bottom: '500',
            zIndex: 'tooltip',
            display: 'flex',
            alignItems: 'center',
            gap: '200',
            bg: 'gray.1200',
            color: 'white',
            borderRadius: 'pill',
            borderWidth: '0',
            borderStyle: 'none',
            px: '500',
            py: '300',
            textStyle: 'bodySm',
            fontWeight: 'medium',
            cursor: 'pointer',
            _hoverSupported: { bg: 'gray.1100' },
          })}
        >
          <span aria-hidden="true">⏩</span>
          Fast forward 7 days
        </button>
      )}

      {phase === 'animating' && (
        // Plain inline keyframes rather than a Panda animation token — Panda
        // only emits `@keyframes` it's been configured with, and adding a
        // custom one to panda.config.ts for a single one-off overlay isn't
        // worth the config surface. A scoped <style> tag needs nothing from
        // the design-system build.
        <>
          <style>{`
            @keyframes fastForwardFade { from { opacity: 0 } to { opacity: 1 } }
            @keyframes fastForwardPulse {
              0% { transform: scale(0.8) rotate(0deg); opacity: 0; }
              40% { transform: scale(1.15) rotate(45deg); opacity: 1; }
              100% { transform: scale(1) rotate(90deg); opacity: 1; }
            }
          `}</style>
          <div
            role="status"
            aria-live="polite"
            className={css({
              position: 'fixed',
              inset: '0',
              zIndex: 'modal.overlay',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              bg: '[rgba(26,24,22,0.55)]',
            })}
            style={{ animation: `fastForwardFade ${ANIMATION_MS}ms ease-out` }}
          >
            <div
              className={css({
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '300',
                color: 'white',
              })}
            >
              <span
                aria-hidden="true"
                className={css({ fontSize: '[48px]', lineHeight: '1', display: 'inline-block' })}
                style={{ animation: `fastForwardPulse ${ANIMATION_MS}ms ease-out` }}
              >
                ⏩
              </span>
              <span className={css({ textStyle: 'headingSm', color: 'white' })}>
                Fast forwarding 7 days…
              </span>
            </div>
          </div>
        </>
      )}
    </>
  )
}
