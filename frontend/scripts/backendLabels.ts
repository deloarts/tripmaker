/**
 * The texts whose keys hold a value of the backend, such as
 * `trips.hints.<kind>`. The components build these keys at run time, so no
 * type notices when the backend gains a value that has no text yet. The
 * values come from backend/openapi/openapi.json, where every enum of a
 * request or an answer stands.
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import {
  BOOKING_STATUSES,
  DETAIL_FIELDS,
  ITEM_KINDS,
  LEG_MODES,
  PAID_STATES,
  PLACE_CATEGORIES,
  ROLES,
  SUBTYPES,
  TRIP_STATUSES,
} from '../src/features/trips/kinds'

interface Schema {
  $ref?: string
  enum?: string[]
  anyOf?: Schema[]
  properties?: Record<string, Schema>
}

const openapi = JSON.parse(readFileSync(join(import.meta.dirname, '../../backend/openapi/openapi.json'), 'utf8')) as {
  components: { schemas: Record<string, Schema> }
}

/** The values a schema allows, also through a reference or as the part of it that is not null. */
function enumOf(schema: Schema | undefined): string[] {
  if (schema?.$ref) return enumOf(openapi.components.schemas[schema.$ref.split('/').at(-1)!])
  return schema?.enum ?? schema?.anyOf?.map(enumOf).find((values) => values.length) ?? []
}

/** The values of a named enum, or of one a property holds as `Schema.property`. */
function valuesOf(name: string): string[] {
  const [schema = '', property] = name.split('.')
  const named = openapi.components.schemas[schema]
  return enumOf(property ? named?.properties?.[property] : named)
}

/** The keys that need a text for every value, with `*` in place of the value. */
const LABELS: Record<string, string[]> = {
  AgentCallOutcome: ['agents.outcomes.*'],
  BannerSeverity: ['adminArea.banner.severities.*'],
  BookingStatus: ['trips.booking.status.*'],
  HintKind: ['trips.hints.*'],
  ItemKind: ['trips.item.kinds.*'],
  LegalKind: ['legal.*'],
  LegMode: ['trips.route.modes.*'],
  ListKind: ['trips.lists.*'],
  MailTemplateKind: ['mailSettings.kinds.*.label', 'mailSettings.kinds.*.hint'],
  MapSourceKind: ['adminMaps.sources.kinds.*', 'adminMaps.sources.urlHints.*'],
  MapSourceRole: ['adminMaps.sources.roles.*'],
  MoveFailureReason: ['adminArea.storage.reasons.*'],
  MoveStatus: ['adminArea.storage.statuses.*'],
  PaidState: ['trips.booking.paid.*'],
  PlaceCategory: ['trips.nearby.categories.*'],
  SecurityEventType: ['securityLog.events.*'],
  StorageProvider: [
    'adminArea.storage.providers.*',
    'adminArea.storage.providerHints.*',
    'adminArea.storage.unavailableHints.*',
  ],
  TripRole: ['trips.role.*'],
  TripStatus: ['trips.status.*'],
  UnitSystem: ['adminArea.general.unitSystems.*'],
  Weekday: ['adminArea.general.weekdays.*'],
  'MailSettingsRequest.security': ['mailSettings.security.*'],
  'MapServiceSettingsRequest.geocoder': ['adminMaps.services.providers.*'],
  'MapServiceSettingsRequest.router': ['adminMaps.services.providers.*'],
  'MapServiceSettingsRequest.place_finder': ['adminMaps.services.providers.*'],
  'RoutedTripResponse.problem': ['trips.route.problem.*'],
}

/** The lists the forms offer, which hold every value of their enum in an order of their own. */
const LISTS: Record<string, readonly string[]> = {
  BookingStatus: BOOKING_STATUSES,
  ItemKind: ITEM_KINDS,
  LegMode: LEG_MODES,
  PaidState: PAID_STATES,
  PlaceCategory: PLACE_CATEGORIES,
  TripRole: ROLES,
  TripStatus: TRIP_STATUSES,
}

/** Enums the check knows but the API does not, and lists that differ from their enum. */
export const enumProblems: string[] = [
  ...[...new Set([...Object.keys(LABELS), ...Object.keys(LISTS)])]
    .filter((name) => !valuesOf(name).length)
    .map((name) => `openapi.json has no values for ${name}`),
  ...Object.entries(LISTS)
    .filter(([name, list]) => [...list].sort().join() !== [...valuesOf(name)].sort().join())
    .map(([name]) => `the list for ${name} in features/trips/kinds.ts differs from openapi.json`),
]

/** Every key that needs a text because the backend, or the item form, has a value for it. */
export const labelKeys: string[] = [
  ...Object.entries(LABELS).flatMap(([name, patterns]) =>
    valuesOf(name).flatMap((value) => patterns.map((pattern) => pattern.replaceAll('*', value))),
  ),
  ...Object.values(SUBTYPES).flatMap((types) => types.map((type) => `trips.item.subtypes.${type}`)),
  ...Object.values(DETAIL_FIELDS).flatMap((fields) => fields.map(({ key }) => `trips.item.fields.${key}`)),
]
