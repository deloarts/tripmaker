/** The kinds of plan items with their icons, types and fields, as the backend knows them. */
import type { Schemas } from '@/core/api/generated'
import type { ItemKind, LegMode, PlaceCategory } from '@/features/trips/types'

export const ITEM_KINDS: readonly ItemKind[] = [
  'stay',
  'rental',
  'activity',
  'area',
  'food',
  'transport',
  'note',
]

const KIND_ICONS: Record<ItemKind, string> = {
  stay: 'mdi-bed-outline',
  rental: 'mdi-car-key',
  activity: 'mdi-camera-outline',
  area: 'mdi-map-marker-radius-outline',
  food: 'mdi-silverware-fork-knife',
  transport: 'mdi-ticket-confirmation-outline',
  note: 'mdi-note-text-outline',
}

const SUBTYPE_ICONS: Record<string, string> = {
  campsite: 'mdi-tent',
  hostel: 'mdi-bunk-bed-outline',
  friends: 'mdi-account-heart-outline',
  camper: 'mdi-rv-truck',
  motorbike: 'mdi-motorbike',
  bike: 'mdi-bike',
  hike: 'mdi-hiking',
  museum: 'mdi-bank-outline',
  beach: 'mdi-beach',
  event: 'mdi-calendar-star',
  cafe: 'mdi-coffee-outline',
  groceries: 'mdi-cart-outline',
  ferry: 'mdi-ferry',
  train: 'mdi-train',
  flight: 'mdi-airplane',
  bus: 'mdi-bus',
}

export const itemIcon = (item: { kind: ItemKind; subtype?: string }): string =>
  SUBTYPE_ICONS[item.subtype ?? ''] ?? KIND_ICONS[item.kind]

export const SUBTYPES: Record<ItemKind, readonly string[]> = {
  stay: ['hotel', 'motel', 'hostel', 'guest_house', 'apartment', 'campsite', 'friends', 'other'],
  rental: ['car', 'camper', 'motorbike', 'bike'],
  activity: ['sight', 'hike', 'museum', 'beach', 'event', 'other'],
  area: [],
  food: ['restaurant', 'cafe', 'groceries'],
  transport: ['ferry', 'train', 'flight', 'bus'],
  note: [],
}

export type DetailType = 'text' | 'number' | 'time'

/** The fields only one kind has. An area's radius and shape have controls of their own. */
export const DETAIL_FIELDS: Record<ItemKind, readonly { key: string; type: DetailType }[]> = {
  stay: [
    { key: 'check_in_from', type: 'time' },
    { key: 'check_in_until', type: 'time' },
    { key: 'check_out_until', type: 'time' },
    { key: 'guests', type: 'number' },
    { key: 'rooms', type: 'number' },
  ],
  rental: [
    { key: 'company', type: 'text' },
    { key: 'vehicle', type: 'text' },
    { key: 'insurance', type: 'text' },
    { key: 'distance_limit', type: 'text' },
  ],
  activity: [
    { key: 'opening_hours', type: 'text' },
    { key: 'duration_minutes', type: 'number' },
  ],
  area: [],
  food: [],
  transport: [
    { key: 'operator', type: 'text' },
    { key: 'number', type: 'text' },
    { key: 'seat', type: 'text' },
  ],
  note: [],
}

/** Kinds that begin at one place and end at another. */
export const HAS_END_PLACE: readonly ItemKind[] = ['rental', 'transport']
/** Kinds that are somewhere to go to: with a date and a location they make up the round of a day. */
export const VISIT_KINDS: readonly ItemKind[] = ['activity', 'area', 'food']

/** Kinds one books rather than just plans. */
export const BOOKABLE: readonly ItemKind[] = ['stay', 'rental', 'transport']

/** How a leg is travelled with a ticket of each type. */
export const TICKET_MODES: Record<string, LegMode> = { flight: 'flight', train: 'train', ferry: 'ferry', bus: 'drive' }

export const LEG_MODES: readonly LegMode[] = ['drive', 'ferry', 'train', 'flight', 'bike', 'walk']
/** The modes a routing service computes; the others follow no road. */
export const ROUTABLE: readonly LegMode[] = ['drive', 'bike', 'walk']

const MODE_ICONS: Record<LegMode, string> = {
  drive: 'mdi-car-outline',
  ferry: 'mdi-ferry',
  train: 'mdi-train',
  flight: 'mdi-airplane',
  bike: 'mdi-bike',
  walk: 'mdi-walk',
}
export const modeIcon = (mode: LegMode): string => MODE_ICONS[mode]

export const PLACE_CATEGORIES: readonly PlaceCategory[] = [
  'hotel',
  'motel',
  'hostel',
  'guest_house',
  'apartment',
  'campsite',
  'restaurant',
  'cafe',
  'groceries',
  'fuel',
  'charging',
  'parking',
  'car_rental',
  'sight',
  'viewpoint',
  'museum',
  'beach',
  'atm',
]

/** What a found place becomes when it is added to the plan. */
export function kindOfCategory(category: string): { kind: ItemKind; subtype: string } {
  if (SUBTYPES.stay.includes(category)) return { kind: 'stay', subtype: category }
  if (SUBTYPES.food.includes(category)) return { kind: 'food', subtype: category }
  if (category === 'car_rental') return { kind: 'rental', subtype: 'car' }
  if (['museum', 'beach', 'sight'].includes(category)) return { kind: 'activity', subtype: category }
  if (category === 'viewpoint') return { kind: 'activity', subtype: 'sight' }
  return { kind: 'activity', subtype: 'other' }
}

export const TRIP_STATUSES: readonly Schemas['TripStatus'][] = ['idea', 'planned', 'done']
export const BOOKING_STATUSES: readonly Schemas['BookingStatus'][] = ['to_book', 'booked', 'cancelled']
export const PAID_STATES: readonly Schemas['PaidState'][] = ['unpaid', 'deposit', 'paid']
export const ROLES: readonly Schemas['TripRole'][] = ['viewer', 'editor', 'owner']
