/** What of a trip the map shows: numbered stops, located items, the legs between stops and the areas. */
import type { FoundPlace, Item, Leg, PlaceRequest, PublicItem, Stop } from '@/features/trips/types'
import { itemIcon, kindOfCategory } from '@/features/trips/kinds'
import { itemTitle } from '@/features/trips/format'
import type { Day } from '@/features/trips/itinerary'
import { isVisit, visitsOf } from '@/features/trips/visits'
import { circle, distanceBetween } from '@/shared/map/geometry'
import type { LatLon, MapArea, MapLine, MapMarker } from '@/shared/map/types'

type AnyItem = Item | PublicItem

/** The bases numbered in travelling order. A stop without a night has no number. */
export const baseNumbers = (stops: readonly Stop[]): Map<string, number> =>
  new Map(stops.filter((stop) => stop.nights).map((stop, index) => [stop.id, index + 1]))

export function stopMarkers(stops: readonly Stop[]): MapMarker[] {
  const numbers = baseNumbers(stops)
  return stops.map(({ id, place }) => {
    const number = numbers.get(id)
    const pin = { id, lat: place.lat, lon: place.lon, tone: 'stop' as const }
    return number
      ? { ...pin, label: `${number}. ${place.name}`, text: String(number) }
      : { ...pin, label: place.name, icon: 'mdi-map-marker-outline' }
  })
}

export const itemMarkers = (items: readonly AnyItem[]): MapMarker[] =>
  items
    .filter((item) => !hasArea(item))
    .flatMap((item) =>
      [item.place, item.end_place].flatMap((place, index) =>
        place && !place.hidden
          ? [
              {
                id: index ? `${END}${item.id}` : item.id,
                lat: place.lat,
                lon: place.lon,
                label: itemTitle(item),
                icon: itemIcon(item),
                tone: 'item' as const,
              },
            ]
          : [],
      ),
    )

// A ride and a rental have a second pin where they end, which needs an id of its own.
const END = 'end-'
/** What a pin stands for, whichever of an item's two pins it is. */
export const markedId = (id: string): string => (id.startsWith(END) ? id.slice(END.length) : id)

// Pins that stand for nothing in the trip yet are known by their position in a list.
const FOUND = 'found-'
const CORNER = 'corner-'
/** The pin of a place somebody picked on the map or in the search. */
export const PICKED = 'picked'
/** The area while it is being drawn. */
const DRAWING = 'drawing'

const indexIn = (prefix: string, id: string): number | null => (id.startsWith(prefix) ? Number(id.slice(prefix.length)) : null)
/** Which of the found places a pin stands for, null for any other pin. */
export const foundIndex = (id: string): number | null => indexIn(FOUND, id)
/** Which corner of the drawn area a pin stands for, null for any other pin. */
export const cornerIndex = (id: string): number | null => indexIn(CORNER, id)

export const foundMarkers = (places: readonly FoundPlace[]): MapMarker[] =>
  places.map((place, index) => ({
    id: `${FOUND}${index}`,
    lat: place.lat,
    lon: place.lon,
    label: place.name,
    icon: itemIcon(kindOfCategory(place.category)),
    tone: 'found',
  }))

export const cornerMarkers = (corners: readonly number[][]): MapMarker[] =>
  corners.map(([lon, lat], index) => ({
    id: `${CORNER}${index}`,
    lat: lat!,
    lon: lon!,
    label: String(index + 1),
    tone: 'muted',
    draggable: true,
  }))

export const drawnArea = (corners: number[][]): MapArea => ({ id: DRAWING, corners })

export const pickedMarker = (place: PlaceRequest, draggable: boolean): MapMarker => ({
  id: PICKED,
  lat: place.lat,
  lon: place.lon,
  label: place.name,
  icon: 'mdi-map-marker-plus-outline',
  tone: 'found',
  draggable,
})

/**
 * The ways between the bases and airports or stations, and on the shown day
 * those that lead through its visits instead. The visits of all days at once
 * would cover the map. With the road of the round drawn, only the ways it does
 * not cover are left. They are dashed, since no road is computed for them.
 */
export const transferLines = (days: readonly Day[], shownDay: number | null, roundDrawn = false): MapLine[] =>
  days.flatMap((day) =>
    (day.number === shownDay ? day.entries : day.access).flatMap((entry) =>
      entry.type === 'transfer' && !(entry.visit && roundDrawn) && !entry.from.hidden && !entry.to.hidden
        ? [
            {
              id: `${day.number}-${entry.key}`,
              points: [entry.from, entry.to].map((p) => [p.lon, p.lat]),
              dashed: true,
              ...(entry.visit ? { tone: 'visit' as const } : {}),
            },
          ]
        : [],
    ),
  )

/** Farther from its base than this, a visit is linked to the wrong one. */
const MAX_LINK_M = 250_000

/**
 * What belongs to which base: a line from it to each of its visits. The visits
 * of the shown day are left out, since their ways are drawn. A line has the id
 * of its visit, so both are selected together.
 */
export function visitLinks(stops: readonly Stop[], items: readonly AnyItem[], shown: Day | null = null): MapLine[] {
  const drawn = new Set(shown ? visitsOf(shown.entries).map((visit) => visit.id) : [])
  return items.flatMap((item) => {
    const base = stops.find((stop) => stop.id === item.stop_id)?.place
    const { place } = item
    if (!base || !place || place.hidden || !isVisit(item) || drawn.has(item.id)) return []
    if (distanceBetween(base, place) > MAX_LINK_M) return []
    return [{ id: item.id, points: [base, place].map((p) => [p.lon, p.lat]), dashed: true, tone: 'visit' as const }]
  })
}

export const legLines = (legs: readonly Leg[]): MapLine[] =>
  legs.map((leg) => ({ id: leg.id, points: leg.geometry, dashed: leg.source !== 'routed' }))

/** The corners of an area item: its drawn shape, or a circle around its place. */
export function cornersOf(item: AnyItem): number[][] | null {
  const details: Record<string, unknown> = 'details' in item ? item.details : {}
  if (Array.isArray(details.shape)) return details.shape as number[][]
  if (typeof details.radius_m === 'number' && item.place) return circle(item.place, details.radius_m)
  return null
}

const hasArea = (item: AnyItem) => item.kind === 'area' && cornersOf(item) !== null

export const itemAreas = (items: readonly AnyItem[]): MapArea[] =>
  items.flatMap((item) => {
    const corners = item.kind === 'area' && !item.place?.hidden ? cornersOf(item) : null
    return corners ? [{ id: item.id, corners }] : []
  })

const locationsOf = (items: readonly AnyItem[]): LatLon[] =>
  items.flatMap((i) => [i.place, i.end_place].flatMap((p) => (p && !p.hidden ? [p] : [])))

const toPoints = (line: readonly number[][]): LatLon[] => line.map(([lon, lat]) => ({ lon: lon!, lat: lat! }))

/** The point or points a stop, an item or a leg is at, empty for anything without a location. */
export function pointsAt(
  { stops, items, legs }: { stops: readonly Stop[]; items: readonly AnyItem[]; legs: readonly Leg[] },
  id: string,
): LatLon[] {
  const stop = stops.find((s) => s.id === id)
  if (stop) return [stop.place]
  const item = items.find((i) => i.id === id)
  if (item) {
    const shape = item.kind === 'area' ? cornersOf(item) : null
    return shape ? toPoints(shape) : locationsOf([item])
  }
  return toPoints(legs.find((l) => l.id === id)?.geometry ?? [])
}

/**
 * Every point worth having in view when a trip opens. Rides only count
 * without anything else, or the flight there would show half a continent.
 */
export function pointsOf(trip: { stops: readonly Stop[]; items: readonly AnyItem[] }): LatLon[] {
  const near = [...trip.stops.map((s) => s.place), ...locationsOf(trip.items.filter((i) => i.kind !== 'transport'))]
  return near.length ? near : locationsOf(trip.items)
}

/** Everything one day is about: where it is spent, the way there and what is planned. */
export const pointsOfDay = (day: Day): LatLon[] => {
  const items = day.entries.flatMap((entry) => (entry.type === 'item' ? [entry.item] : []))
  const near = [
    ...(day.stop ? [day.stop.place] : []),
    ...day.arrivals.map((stop) => stop.place),
    ...day.travel.flatMap(({ leg }) => toPoints(leg.geometry)),
    ...day.entries.flatMap((entry) => (entry.type === 'transfer' ? [entry.from, entry.to].filter((p) => !p.hidden) : [])),
    ...locationsOf(items.filter((item) => item.kind !== 'transport')),
  ]
  return near.length ? near : locationsOf(items)
}

/** Several credits of the map services as one, naming nobody twice. */
export function joinCredits(...credits: (string | undefined)[]): string {
  return [...new Set(credits.flatMap((credit) => (credit ? credit.split(' | ') : [])))].join(' | ')
}
