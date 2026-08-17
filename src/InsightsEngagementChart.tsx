// ─── Engagement chart ──────────────────────────────────────────────────────────
// "Buyers engaging with your listing" — ported from
// spotlight-listings-for-teams/src/EngagementChart.tsx. One `LineChart` instance,
// not four: the ContentSwitch changes `metric` state, which changes what
// `getSeriesForListing` returns, which changes `data.datasets` in place.
//
// Divergence from the source file: that prototype also depended on a
// `usePromotionStore` re-render hook, needed there because its promotion flow
// mutates a listing's `promotionStatus` in place and moves a dev clock, neither
// of which changes the listing prop's identity. This project has no promotion
// flow, so `listing` is the only thing the chart's data can depend on and the
// memo is keyed on it directly.

import { useMemo } from 'react'
import type { Chart, ChartData, ChartOptions, Plugin } from 'chart.js'
import { ContentSwitch, DataLegendItem, LineChart } from '@rdc-npm/rdc-ui-v4'
import { css } from 'styled-system/css'
import { hstack, vstack } from 'styled-system/patterns'
import { token } from 'styled-system/tokens'
import {
  METRIC_LABEL,
  METRIC_ORDER,
  getSeriesForListing,
  overWindowPhrase,
  windowLabel,
  type InsightsListing,
  type MetricKey,
} from './insightsSeries'

// Figma's two teals (`12b-body.png`): `teal.500` / `teal.900`. The raw ramp, not
// the semantic `data.sequential.teal.*` aliases — those resolve to CSS custom
// properties, which a `<canvas>` can't read; `token()` returns the resolved hex.
const SIMILAR_COLOR = token('colors.teal.500')
const YOURS_COLOR = token('colors.teal.900')

// The DOM legend can use the semantic aliases — `DataLegendItem` only adds its
// WCAG-3:1 outline to the light swatch when it recognises one of these strings.
const SIMILAR_LEGEND_COLOR = token('colors.data.sequential.teal.500')
const YOURS_LEGEND_COLOR = token('colors.data.sequential.teal.900')
const MARKER_COLOR = token('colors.gray.1200')
const GRID_COLOR = token('colors.gray.300')
const AXIS_TEXT_COLOR = token('colors.gray.700')
// Figma node 7570:50951 ("Promotion info") sets the caption's text and icon to
// `text.base`, not the lighter axis-tick gray — it reads as a labeled fact
// about the chart, not another axis tick.
const PROMOTION_CAPTION_COLOR = token('colors.text.base')

const SIMILAR_LABEL = 'Similar non-promoted listings (avg.)'
const YOURS_LABEL = 'Your listing'
const SIMILAR_TOOLTIP_LABEL = 'Similar listings (avg.)'
const MARKER_LABEL = 'Promotion started'

// Bucketed rather than a fixed lookup, so a "Since promoted" window of any
// length still picks a sensible tick-thinning stride, not just the three presets.
// How many x-axis labels to show, not a stride — bucketed rather than a fixed
// lookup so a "Since promoted" or "Promotion window" span of any length still
// gets a sensible number of labels, not just the three presets.
function labelCountFor(days: number): number {
  if (days <= 7) return days
  return 7
}

/**
 * Which label indices to actually show, evenly spaced across the full range
 * including both endpoints — not a fixed stride from day 0 with the last day
 * forced on separately. The forced-last-label version left an odd short gap
 * right before the end whenever `(length - 1)` wasn't a multiple of the
 * stride (e.g. a 13-day "Promotion window": stride 5 landed on 0, 5, 10, then
 * jumped straight to the forced 12 — a 2-day gap next to three 5-day ones).
 * This instead picks `count` positions by evenly dividing the index range,
 * so the visible gaps are as uniform as integer rounding allows.
 */
function evenlySpacedIndices(length: number, count: number): Set<number> {
  if (length <= count) return new Set(Array.from({ length }, (_, i) => i))
  const indices = new Set<number>()
  for (let i = 0; i < count; i += 1) {
    indices.add(Math.round((i * (length - 1)) / (count - 1)))
  }
  return indices
}

const PROMOTION_START_CAPTION = 'Promotion start'

// IconZapFilled's own path (24×24 viewBox) — node 7570:50951's "Promo icon" is
// this same bolt, just at caption scale. Drawn as a canvas Path2D rather than
// a rasterized `<img>` so the plugin has no asset to load asynchronously and
// so its color always matches the caption text exactly.
const ZAP_PATH_D =
  'M13.136 2.066a1 1 0 0 1 .636 1.041L13.114 9.2H19a1 1 0 0 1 .811 1.584l-7.777 10.8a1 1 0 0 1-1.806-.691l.658-6.093H5a1 1 0 0 1-.811-1.584l7.777-10.8a1 1 0 0 1 1.17-.35'
const ZAP_VIEWBOX = 24
// Figma's "Promo icon" box is 16px; a hair smaller reads better next to
// 12px caption text without this canvas render feeling oversized.
const ZAP_ICON_SIZE = 12
// size/spacing/100 — the gap between the icon and the caption text.
const ZAP_TEXT_GAP = 4

interface PromotionStartCaptionOptions {
  index: number | null
}

/**
 * Draws the "Promotion start" caption — bolt icon + label — under the
 * marker's x-axis tick, per Figma node 7570:50951 ("Promotion info"). A
 * Chart.js plugin rather than an absolutely-positioned div, for the same
 * reason the marker itself is a dataset: canvas content should stay canvas
 * content so it can't drift out of sync with a resize or a re-plotted axis.
 *
 * A single stable plugin object (module-level, registered once via
 * `chartProps.plugins` below) rather than one rebuilt per render closing over
 * the current index — react-chartjs-2 applies a changed `data`/`options` prop
 * to the live Chart.js instance on every render, but it does **not** re-apply
 * the `plugins` array on update, only at the chart's initial construction. A
 * plugin instance built fresh each render (closing over that render's
 * `promotionStartIndex`) therefore only ever draws with whatever index was
 * current the first time the chart mounted — every later timeframe switch
 * moved the dashed marker (a dataset, which *is* part of the reactive update
 * path) while this stayed frozen in place. Reading the index from
 * `chart.options.plugins.promotionStartCaption` instead — which Chart.js does
 * merge into the live instance on every `options` update — keeps the caption
 * following the line.
 *
 * The chart's `layout.padding.bottom` (set in `options`, below) reserves the
 * extra row this needs; drawing it in `afterDraw` without that reserved space
 * would clip the text or overlap the tick labels above it.
 */
const promotionStartCaptionPlugin: Plugin<'line'> = {
  id: 'promotionStartCaption',
  afterDraw(chart: Chart) {
    // Cast: `promotionStartCaption` isn't a plugin Chart.js's own types know
    // about, so its options aren't in `PluginOptionsByType`'s generated shape.
    const pluginsOptions = chart.options.plugins as
      | Record<string, PromotionStartCaptionOptions | undefined>
      | undefined
    const pluginOptions = pluginsOptions?.promotionStartCaption
    const promotionStartIndex = pluginOptions?.index ?? null
    if (promotionStartIndex === null) return
    const xScale = chart.scales.x
    if (!xScale) return
    // Not `getPixelForTick` — on a category scale, that maps through the
    // scale's post-formatting tick list, and once most labels are hidden by
    // `LABEL_STRIDE` (any timeframe past 7 days), that list's positions no
    // longer line up 1:1 with data indices. `getPixelForValue(value, index)`
    // is what the dashed marker dataset resolves its own x position through
    // (Chart.js maps a dataset point to its category by index, not by tick),
    // so using it here too is what keeps this caption glued to that line.
    // Chart.js's `CategoryScale.getPixelForValue(value)` takes one argument —
    // no `index` parameter, despite the base `Scale` class's type signature
    // suggesting one. When `value` is already a plain number, it skips label
    // lookup entirely and treats that number as the raw category index — the
    // same index space a dataset's points resolve through — so passing the
    // index straight through is the correct, direct route to its pixel.
    const xPixel = xScale.getPixelForValue(promotionStartIndex)
    if (Number.isNaN(xPixel)) return

    const { ctx } = chart
    ctx.save()
    ctx.font = '12px inherit, sans-serif'
    ctx.fillStyle = PROMOTION_CAPTION_COLOR
    ctx.textBaseline = 'alphabetic'

    const textWidth = ctx.measureText(PROMOTION_START_CAPTION).width
    const rowWidth = ZAP_ICON_SIZE + ZAP_TEXT_GAP + textWidth
    // Clamped to the plot area's own edges, not just centered on `xPixel` —
    // a promotion that started on the first or last visible day centers this
    // row right at the chart's edge, and an uncentered caption would run past
    // the canvas and clip. `chartArea.left/right` is what the axis itself is
    // drawn within, so clamping to it keeps the row fully inside the same
    // bounds the date labels respect.
    const rowLeft = Math.max(
      chart.chartArea.left,
      Math.min(xPixel - rowWidth / 2, chart.chartArea.right - rowWidth),
    )
    // `layout.padding.bottom` (below, in `options`) reserves space *between*
    // `xScale.bottom` (the bottom of the axis box, including its tick
    // labels) and `chart.height` (the true canvas edge) — not, as it might
    // look, extra room inside the axis box itself. So the caption belongs
    // in that outer margin, anchored to `chart.height`, not to
    // `xScale.bottom` — anchoring there instead lands right on top of the
    // date labels the axis box already drew.
    const rowBottom = chart.height - 4

    const zapScale = ZAP_ICON_SIZE / ZAP_VIEWBOX
    ctx.save()
    ctx.translate(rowLeft, rowBottom - ZAP_ICON_SIZE)
    ctx.scale(zapScale, zapScale)
    ctx.fill(new Path2D(ZAP_PATH_D), 'evenodd')
    ctx.restore()

    ctx.textAlign = 'left'
    ctx.fillText(PROMOTION_START_CAPTION, rowLeft + ZAP_ICON_SIZE + ZAP_TEXT_GAP, rowBottom)
    ctx.restore()
  },
}

export interface EngagementChartProps {
  listing: InsightsListing
  timeframe: number
  metric: MetricKey
  onMetricChange: (metric: MetricKey) => void
}

export function EngagementChart({ listing, timeframe, metric, onMetricChange }: EngagementChartProps) {
  const series = useMemo(
    () => getSeriesForListing(listing, metric, timeframe),
    [listing, metric, timeframe],
  )

  const metricLabel = METRIC_LABEL[metric]

  const data: ChartData<'line'> = useMemo(() => {
    const datasets: ChartData<'line'>['datasets'] = [
      {
        label: SIMILAR_TOOLTIP_LABEL,
        data: series.similar,
        backgroundColor: SIMILAR_COLOR,
        borderColor: SIMILAR_COLOR,
        tension: 0.3,
      },
      {
        label: YOURS_LABEL,
        data: series.yours,
        backgroundColor: YOURS_COLOR,
        borderColor: YOURS_COLOR,
        tension: 0.3,
      },
    ]

    if (series.promotionStartIndex !== null) {
      const markerX = series.labels[series.promotionStartIndex]
      const yMax = Math.max(...series.yours, ...series.similar)
      datasets.push({
        label: MARKER_LABEL,
        data: [
          { x: markerX, y: 0 },
          { x: markerX, y: yMax },
        ] as unknown as number[],
        borderColor: MARKER_COLOR,
        backgroundColor: MARKER_COLOR,
        borderDash: [3, 3],
        borderWidth: 1,
        pointRadius: 0,
        pointHoverRadius: 0,
        tension: 0,
        order: 99,
      })
    }

    return { labels: series.labels, datasets }
  }, [series])

  const options: ChartOptions<'line'> = useMemo(() => {
    const visibleLabelIndices = evenlySpacedIndices(series.labels.length, labelCountFor(timeframe))

    return {
      // Reserves the row the promotionStartCaption plugin draws into, below
      // the x-axis tick labels.
      layout: { padding: { bottom: series.promotionStartIndex !== null ? 26 : 0 } },
      plugins: {
        tooltip: {
          mode: 'index',
          intersect: false,
          filter: item => item.dataset.label !== MARKER_LABEL,
          callbacks: {
            title: items => (items.length > 0 ? `${metricLabel}: ${items[0].label}` : metricLabel),
          },
        },
        legend: {
          labels: { filter: item => item.text !== MARKER_LABEL },
        },
        // Read by `promotionStartCaptionPlugin.afterDraw` — see that plugin's
        // comment for why the index lives here (in `options`, which Chart.js
        // does reactively re-apply) rather than closed over by the plugin
        // function itself (which it doesn't).
        promotionStartCaption: { index: series.promotionStartIndex },
      },
      interaction: { mode: 'index', intersect: false },
      scales: {
        x: {
          grid: { display: false },
          ticks: {
            color: AXIS_TEXT_COLOR,
            autoSkip: false,
            // Bolds the promotion-start tick's date so it reads as the
            // anchor for the caption drawn beneath it.
            font: ctx => ({
              weight: ctx.index === series.promotionStartIndex ? 'bold' : 'normal',
            }),
            callback(_value, index) {
              return visibleLabelIndices.has(index) ? series.labels[index] : null
            },
          },
        },
        y: {
          beginAtZero: true,
          // Without this, the y-axis max is fit tightly to the highest data
          // point — including the dashed promotion marker, which is drawn
          // exactly at that max — so whenever the max happened to land on a
          // "nice" tick value, the line/marker rendered flush against the
          // plot's top edge with no headroom, reading as clipped. 10% grace
          // guarantees visible space above the peak regardless of the data.
          grace: '10%',
          grid: { color: GRID_COLOR },
          border: { display: false },
          ticks: { color: AXIS_TEXT_COLOR, padding: 8 },
        },
      },
    }
  }, [metricLabel, timeframe, series.labels, series.promotionStartIndex])

  return (
    <div className={vstack({ alignItems: 'stretch', gap: '400' })}>
      <h3 className={css({ textStyle: 'headingSm', color: 'text.base' })}>
        Buyers engaging with your listing
      </h3>

      <div
        className={hstack({
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '400',
          flexWrap: 'wrap',
        })}
      >
        <ContentSwitch size="sm" aria-label="Chart metric">
          {METRIC_ORDER.map(key => (
            <ContentSwitch.Item
              key={key}
              selected={metric === key}
              aria-pressed={metric === key}
              onClick={() => onMetricChange(key)}
            >
              {METRIC_LABEL[key]}
            </ContentSwitch.Item>
          ))}
        </ContentSwitch>

        {/* Divergence: LineChart's built-in legend renders full-width above the
            plot, so it can't sit on the ContentSwitch's line as Figma shows.
            `hideLegend` + two `DataLegendItem`s places it where the design has
            it, at the cost of the built-in legend's click-to-hide-a-series
            behaviour — not in Figma, not a documented requirement. */}
        <div className={hstack({ gap: '400', alignItems: 'center' })} aria-hidden="true">
          <DataLegendItem dataColor={SIMILAR_LEGEND_COLOR}>{SIMILAR_LABEL}</DataLegendItem>
          <DataLegendItem dataColor={YOURS_LEGEND_COLOR}>{YOURS_LABEL}</DataLegendItem>
        </div>
      </div>

      <LineChart
        data={data}
        options={options}
        hideLegend
        hideDataPoints
        chartHeight="320px"
        // Escape hatch, per CLAUDE.md's caution — used only to register the
        // promotion-start caption plugin, which doesn't touch the legend.
        chartProps={{ plugins: [promotionStartCaptionPlugin] }}
        chartAriaLabel={
          `${metricLabel} ${overWindowPhrase(timeframe)}: ` +
          `this listing totalled ${series.yoursTotal.toLocaleString('en-US')} versus ` +
          `${series.similarTotal.toLocaleString('en-US')} for similar non-promoted listings. ` +
          'The same figures are in the following table.'
        }
      />

      {/* Non-visual route to the same numbers — visually hidden rather than
          collapsed behind a control, so it's always in the a11y tree and reads
          the same `series` object as the plot. */}
      <table className={css({ srOnly: true })}>
        <caption>
          {metricLabel} by day, {windowLabel(timeframe).toLowerCase()}
          {series.promotionStartIndex !== null &&
            `. Promotion started ${series.labels[series.promotionStartIndex]}.`}
        </caption>
        <thead>
          <tr>
            <th scope="col">Date</th>
            <th scope="col">{YOURS_LABEL}</th>
            <th scope="col">{SIMILAR_LABEL}</th>
          </tr>
        </thead>
        <tbody>
          {series.labels.map((label, index) => (
            <tr key={series.isoDates[index]}>
              <th scope="row">
                {label}
                {index === series.promotionStartIndex && ' (promotion started)'}
              </th>
              <td>{series.yours[index].toLocaleString('en-US')}</td>
              <td>{series.similar[index].toLocaleString('en-US')}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row">Total</th>
            <td>{series.yoursTotal.toLocaleString('en-US')}</td>
            <td>{series.similarTotal.toLocaleString('en-US')}</td>
          </tr>
        </tfoot>
      </table>
    </div>
  )
}
