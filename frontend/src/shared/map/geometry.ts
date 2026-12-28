/** Small geometry helpers for what the map draws. */
import type { LatLon } from './types'

const EARTH_RADIUS_M = 6_371_000
const rad = (degrees: number) => (degrees * Math.PI) / 180
const deg = (radians: number) => (radians * 180) / Math.PI

/** West, south, east and north. */
export type Bounds = [number, number, number, number]

/** The smallest box around the points, or null without any. */
export function boundsOf(points: readonly LatLon[]): Bounds | null {
  if (!points.length) return null
  const lats = points.map((p) => p.lat)
  const lons = points.map((p) => p.lon)
  return [Math.min(...lons), Math.min(...lats), Math.max(...lons), Math.max(...lats)]
}

/** The metres between two points along the surface of the earth. */
export function distanceBetween(a: LatLon, b: LatLon): number {
  const h =
    Math.sin(rad(b.lat - a.lat) / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lon - a.lon) / 2) ** 2
  return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(h))
}

/** A circle as a polygon, since a map layer knows no radius in metres. */
export function circle(centre: LatLon, radiusM: number, corners = 64): number[][] {
  const distance = radiusM / EARTH_RADIUS_M
  const lat = rad(centre.lat)
  return Array.from({ length: corners }, (_, i) => {
    const bearing = (2 * Math.PI * i) / corners
    const cornerLat = Math.asin(
      Math.sin(lat) * Math.cos(distance) + Math.cos(lat) * Math.sin(distance) * Math.cos(bearing),
    )
    const offset = Math.atan2(
      Math.sin(bearing) * Math.sin(distance) * Math.cos(lat),
      Math.cos(distance) - Math.sin(lat) * Math.sin(cornerLat),
    )
    return [centre.lon + deg(offset), deg(cornerLat)]
  })
}

/** The middle of a drawn area's corners. */
export function centreOf(corners: readonly number[][]): LatLon {
  const sum = corners.reduce<[number, number]>(
    ([lon, lat], corner) => [lon + corner[0]!, lat + corner[1]!],
    [0, 0],
  )
  return { lon: sum[0] / corners.length, lat: sum[1] / corners.length }
}

/** Longitude back into the range of -180 to 180, after panning around the world. */
export function wrapLon(lon: number): number {
  return ((((lon + 180) % 360) + 360) % 360) - 180
}
