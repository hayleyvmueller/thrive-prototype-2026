// ─── Property photography ──────────────────────────────────────────────────────
// Most of these are the actual photos from the Figma file, exported from the
// design's image fills (node 6408:58198, Property column cells
// 6408:58257–58265) and committed under src/assets/listings/. Downsized to
// 640px wide — the largest slot that renders them is the detail page's
// 234×156 CardMedia, so 640 covers it at 2x.
//
// Figma's own table reuses the Maple Drive photo on the Northwest Way row (it
// only exported nine distinct photos for ten rows) — but two active listings
// showing the same photo reads as a data bug in a working prototype, so this
// map doesn't repeat a photo across two different addresses. `northwest-way`
// and the five `sold-*` photos are the exception: real stock photos
// (Unsplash, free to use under the Unsplash License — no attribution
// required), pulled in because Figma had nothing distinct to offer these
// rows. Rows still without an entry fall back to the neutral house-glyph
// placeholder (see `Thumbnail` in ListingsScreen.tsx) rather than borrowing
// someone else's photo.

import mapleDrive from './assets/listings/maple-drive.jpg'
import broadwayLn from './assets/listings/broadway-ln.jpg'
import sunnyhillWay from './assets/listings/sunnyhill-way.jpg'
import oakAvenue from './assets/listings/oak-avenue.jpg'
import sawtelleBlvd from './assets/listings/sawtelle-blvd.jpg'
import mockingbirdLn from './assets/listings/mockingbird-ln.jpg'
import elmStreet from './assets/listings/elm-street.jpg'
import mapleAve from './assets/listings/maple-ave.jpg'
import northwestWay from './assets/listings/northwest-way.jpg'
import soldWillowbend from './assets/listings/sold-willowbend.jpg'
import soldRiverside from './assets/listings/sold-riverside.jpg'
import soldMeadowlark from './assets/listings/sold-meadowlark.jpg'
import soldCopperfield from './assets/listings/sold-copperfield.jpg'
import soldHawthorne from './assets/listings/sold-hawthorne.jpg'

const IMAGE_BY_ROW: Record<string, string> = {
  'row-1': mapleDrive,
  'row-2': broadwayLn,
  'row-3': sunnyhillWay,
  'row-4': oakAvenue,
  'row-5': northwestWay,
  'row-6': sawtelleBlvd,
  'row-7': mockingbirdLn,
  'row-8': elmStreet,
  'row-9': mapleAve,
  // row-10 (789 Cedar Ridge Court) is new to this build — no Figma photo
  // exists for it, so it falls back to the placeholder too.
  'sold-1': soldWillowbend, // 212 Willowbend Drive
  'sold-2': soldRiverside, // 845 Riverside Terrace
  'sold-3': soldMeadowlark, // 310 Meadowlark Lane
  'sold-4': soldCopperfield, // 1502 Copperfield Circle
  'sold-5': soldHawthorne, // 67 Hawthorne Place
}

/** The listing's photo, or undefined when we have no imagery for that row. */
export function getPropertyImage(rowId: string): string | undefined {
  return IMAGE_BY_ROW[rowId]
}
