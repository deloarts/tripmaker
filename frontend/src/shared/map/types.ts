/** What a page hands to the map. Coordinates are WGS 84 degrees. */
import type { Schemas } from '@/core/api/generated'

export type MapSource = Schemas['MapSourceResponse']

export interface LatLon {
  lat: number
  lon: number
}

export type MarkerTone = 'stop' | 'item' | 'found' | 'muted'

export interface MapMarker extends LatLon {
  id: string
  /** Read by screen readers and shown as the tooltip. */
  label: string
  tone: MarkerTone
  /** A short text inside the pin, such as the stop's number. */
  text?: string
  /** An mdi class inside the pin instead of a text. */
  icon?: string
  draggable?: boolean
}

export interface MapLine {
  id: string
  /** Longitude and latitude pairs, the order of GeoJSON. */
  points: number[][]
  /** Dashed for a line that follows no road. */
  dashed: boolean
  /** A way to a visit has a colour of its own; everything else takes the accent. */
  tone?: 'visit'
}

export interface MapArea {
  id: string
  /** The corners as longitude and latitude pairs, without repeating the first. */
  corners: number[][]
}
