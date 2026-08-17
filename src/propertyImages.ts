// ─── Property photography ──────────────────────────────────────────────────────
// The actual photos from the Figma file, exported from the design's image fills
// (node 6408:58198, Property column cells 6408:58257–58265) and committed under
// src/assets/listings/. Downsized to 640px wide — the largest slot that renders
// them is the detail page's 234×156 CardMedia, so 640 covers it at 2x.
//
// Figma's own table reuses the Maple Drive photo on the Northwest Way row (it
// only exported nine distinct photos for ten rows) — but two active listings
// showing the same photo reads as a data bug in a working prototype, so this
// map no longer repeats a photo across two different addresses. Rows without
// an entry fall back to the neutral house-glyph placeholder (see `Thumbnail`
// in ListingsScreen.tsx) rather than borrowing someone else's photo.

import mapleDrive from './assets/listings/maple-drive.jpg'
import broadwayLn from './assets/listings/broadway-ln.jpg'
import sunnyhillWay from './assets/listings/sunnyhill-way.jpg'
import oakAvenue from './assets/listings/oak-avenue.jpg'
import sawtelleBlvd from './assets/listings/sawtelle-blvd.jpg'
import mockingbirdLn from './assets/listings/mockingbird-ln.jpg'
import elmStreet from './assets/listings/elm-street.jpg'
import mapleAve from './assets/listings/maple-ave.jpg'

const IMAGE_BY_ROW: Record<string, string> = {
  'row-1': mapleDrive,
  'row-2': broadwayLn,
  'row-3': sunnyhillWay,
  'row-4': oakAvenue,
  // row-5 (1001 Northwest Way) has no photo of its own — Figma's mock reused
  // Maple Drive's, which this build won't do. Falls back to the placeholder
  // until a ninth real photo is available (see propertyImages.ts's note to
  // the design).
  'row-6': sawtelleBlvd,
  'row-7': mockingbirdLn,
  'row-8': elmStreet,
  'row-9': mapleAve,
  // row-10 (789 Cedar Ridge Court) is new to this build — no Figma photo
  // exists for it, so it falls back to the placeholder too.
  //
  // The Sold tab's five rows used to reuse row-1..row-5's addresses (as the
  // same properties, later sold) and borrowed their photos on that basis.
  // They're now distinct addresses (see `SOLD_ROWS`), so reusing a For-sale
  // row's photo would just create a new instance of the exact bug this file
  // exists to avoid — two different addresses, one photo. All five sold rows
  // fall back to the placeholder until they have photos of their own.
}

/** The listing's photo, or undefined when we have no imagery for that row. */
export function getPropertyImage(rowId: string): string | undefined {
  return IMAGE_BY_ROW[rowId]
}
