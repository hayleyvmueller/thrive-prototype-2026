// ─── Property photography ──────────────────────────────────────────────────────
// The actual photos from the Figma file, exported from the design's image fills
// (node 6408:58198, Property column cells 6408:58257–58265) and committed under
// src/assets/listings/. Downsized to 640px wide — the largest slot that renders
// them is the detail page's 234×156 CardMedia, so 640 covers it at 2x.
//
// Figma reuses the Maple Drive photo on the Northwest Way row, and only supplies
// nine rows; row-10 reuses Sunnyhill's photo the same way.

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
  'row-5': mapleDrive,
  'row-6': sawtelleBlvd,
  'row-7': mockingbirdLn,
  'row-8': elmStreet,
  'row-9': mapleAve,
  'row-10': sunnyhillWay,
  // The Sold tab lists the same first five properties, so they share the photos.
  'sold-1': mapleDrive,
  'sold-2': broadwayLn,
  'sold-3': sunnyhillWay,
  'sold-4': oakAvenue,
  'sold-5': mapleDrive,
}

/** The listing's photo, or undefined when we have no imagery for that row. */
export function getPropertyImage(rowId: string): string | undefined {
  return IMAGE_BY_ROW[rowId]
}
