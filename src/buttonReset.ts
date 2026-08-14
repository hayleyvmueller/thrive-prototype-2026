// ─── Bare-button reset ─────────────────────────────────────────────────────────
// Ported from spotlight-listings-for-teams/src/buttonReset.ts. A few Insights
// controls are hand-rolled `<button>`s (tooltip triggers), which should carry no
// user-agent button chrome — this project's Panda config emits no preflight, so
// a bare `<button>` otherwise shows a `2px outset` border and gray fill Figma
// doesn't have. Appearance still comes from tokens at each call site.
export const bareButton = {
  appearance: 'none',
  bg: 'transparent',
  borderWidth: '0',
  borderStyle: 'none',
  p: '0',
  m: '0',
  font: 'inherit',
  color: 'inherit',
  textAlign: 'start',
} as const
