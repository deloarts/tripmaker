import type { Schemas } from '@/core/api/generated'

export type Trip = Schemas['TripResponse']
export type TripSummary = Schemas['TripSummaryResponse']
export type PublicTrip = Schemas['PublicTripResponse']
export type Stop = Schemas['StopResponse']
export type Leg = Schemas['LegResponse']
export type Item = Schemas['ItemResponse']
export type PublicItem = Schemas['PublicItemResponse']
export type Booking = Schemas['BookingResponse']
export type BookingRow = Schemas['BookingRow']
export type Hint = Schemas['HintResponse']
export type Member = Schemas['MemberResponse']
export type TripList = Schemas['ListResponse']
export type Photo = Schemas['PhotoResponse']
export type Document = Schemas['DocumentResponse']
export type Invitation = Schemas['InvitationResponse']
export type Place = Schemas['PlaceResponse']
export type FoundPlace = Schemas['FoundPlaceResponse']
export type RoutedTrip = Schemas['RoutedTripResponse']
export type RouteProblem = NonNullable<RoutedTrip['problem']>

// The generated types leave fields with a default optional; a form always holds all of them.
export type TripRequest = Required<Schemas['TripRequest']>
export type StopRequest = Required<Schemas['StopRequest']>
export type NewStopRequest = Required<Schemas['NewStopRequest']>
export type LegRequest = Required<Schemas['LegRequest']>
export type ItemRequest = Required<Schemas['ItemRequest']>
export type BookingRequest = Required<Schemas['BookingRequest']>
export type ListRequest = Required<Schemas['ListRequest']>
export type PlaceRequest = Required<Schemas['PlaceRequest']>
export type ShareRequest = Required<Schemas['ShareRequest']>

export type ItemKind = Schemas['ItemKind']
export type LegMode = Schemas['LegMode']
export type TripRole = Schemas['TripRole']
export type TripStatus = Schemas['TripStatus']
export type PlaceCategory = Schemas['PlaceCategory']
