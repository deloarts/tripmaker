# trips

The rules of a trip: what it consists of, how it is changed, how its dates follow from the plan, who may do what, and what leaves the instance. The code is `backend/src/trips`; maps and the outside map services are in [maps.md](maps.md). The concept is in [CONTRIBUTING.md section 1](../CONTRIBUTING.md#1-architecture-in-one-page).

- [1 the aggregate and its version](#1-the-aggregate-and-its-version)
- [2 the trip itself](#2-the-trip-itself)
- [3 stops, dates and places](#3-stops-dates-and-places)
- [4 local times and time zones](#4-local-times-and-time-zones)
- [5 legs](#5-legs)
- [6 items](#6-items)
- [7 bookings and costs](#7-bookings-and-costs)
- [8 hints](#8-hints)
- [9 roles and members](#9-roles-and-members)
- [10 public links](#10-public-links)
- [11 lists, documents and photos](#11-lists-documents-and-photos)
- [12 reminders](#12-reminders)
- [13 import, export and duplicating](#13-import-export-and-duplicating)
- [14 live events](#14-live-events)
- [15 drafts of AI agents](#15-drafts-of-ai-agents)
- [16 accounts, their export and their deletion](#16-accounts-their-export-and-their-deletion)

## 1 the aggregate and its version

1. A trip is one aggregate ([ADR 0007](../adr/0007-trip-as-one-aggregate.md)): `Trip` with its stops, legs, items, lists, photos, members and public links (`domain/entities/trip.py`). `ITripRepository` loads and saves it whole. A save matches the children by public id and updates, adds or deletes rows accordingly, so a child keeps its id for as long as it exists.
2. Every change goes through `TripEditor` (`application/services/trip_editor.py`): `open` loads the trip, checks the caller's role and compares the version, `save` stores, commits and announces it. A use case never writes a trip around it.
3. A new trip has version 1 after its first save, and every save raises it by one. Every route that changes a trip takes the required query parameter `version`, the version the change is based on. When the stored version is another one, the answer is 409 `TripChangedError`; the database update repeats the comparison, so two changes in the same moment cannot both pass.
4. The answer to a change holds the whole trip in its new version, and a client replaces its copy with it. After a 409 a client loads the trip again and lets the person repeat the change; it never retries on its own with the new version.
5. Creating, deleting and duplicating a trip and accepting, declining and leaving take no version, since they do not depend on what the caller has seen.
6. The queries behind lists, reminders and file checks load only the parts of a trip they need. Such a trip is for reading only and must never be saved.
7. The limits are constants beside the use cases (`trip_builder.py`, `plan_items.py`, `manage_trips.py`): 200 stops, 1,000 items, 10 points on the way of one leg, 50 lists with 500 entries each, 1,000 photos, 20 documents per item, 100 members and 20 public links. Going past one answers 422 `InvalidTripError`.

## 2 the trip itself

1. A trip has a title, a description, a cover image, an optional start date and end date, a currency, a distance unit (`km` or `mi`), an optional limit for the minutes driven on one leg, a status (`idea`, `planned`, `done`) and an archived flag.
2. Creating one needs `write:trips`; the creator becomes its first owner. Everything after that follows from the role in the trip (section 9), and no permission opens other people's trips, not even to administrators. What others see of a trip its owner opened to everybody is in section 9.
3. The currency is a three-letter code whose form is checked, not its existence. It is the default for prices without a currency of their own. The form for a new trip starts with EUR and kilometres (`DEFAULT_CURRENCY` and `DEFAULT_UNIT` in `features/trips/format.ts`).
4. Every date of a trip lies between the years 1900 and 2200, otherwise the answer is 422.
5. A trip without a start date is possible at any time. Its stops then have no derived dates, unless one has a fixed arrival, from which the later ones follow, or something in it has a date (section 3).
6. `POST /trips/{id}/move` starts the trip on another day and shifts the start date, the end date, every fixed arrival and the dates of every item by the same number of days. Times of day stay, and so does the end of a free cancellation, because a booking does not move by itself. Without a start date there is nothing to move (422).

7. The end date is the planned last day. It needs a start date and cannot lie before it (422 `InvalidTripError`). It never changes by itself: a plan that is shorter or longer is reported as a hint (section 8). Moving the trip moves it along, and a copy keeps it. Without one, the trip ends with what is in it.

## 3 stops, dates and places

The day is what a trip is planned by; the stops say where the days are spent ([ADR 0012](../adr/0012-days-before-route.md)). Days are not stored. The frontend builds them from the derived dates (`features/trips/itinerary.ts`): each has its stop, its items and the legs that lead into it, which are shown between the days and not as something planned; a leg through the night stands between the day it leaves on and the next. A trip without dates has numbered days counted from the nights. A stop added for a certain day takes its position from the dates, and a fixed arrival only when the stops before it do not already lead there (`slotFor`).

On screen a stop is called a base, since it is where one sleeps, and the `place` of a stop or an item, its point on the map, is called a location. Code, API and MCP tools keep the names `stop` and `place`.

What one goes to see, do or eat on a day is a visit ([ADR 0013](../adr/0013-bases-and-visits.md)): an item of the kind `activity`, `area` or `food` (`VISIT_KINDS`) with a start date or a stop. A day has any number of them, and they never change a base, its nights or a date. The rules are in `features/trips/visits.ts` and `rides.ts`:

- Everything planned on a day can be dragged into any order: visits, rides, rentals and stays, and the end of one that lasts longer as an entry of its own. `PUT /trips/{id}/days/{day}/order` names the entries of the day and stores their positions (`day_position`, `end_day_position`); those it does not name go back to their usual place. An entry that is not on that day is refused with 422. The frontend refuses an order that contradicts two times. Only a visit is dragged to another day, since a booking has its date.
- A position belongs to its date: changing the date clears it, and moving the whole trip keeps it. Times win over positions when one is changed later, so the entries with a time always follow each other (`features/trips/dayOrder.ts`).
- Without a position, an entry with a time takes its place by the time. One without a time stands around noon, a check-out in the morning and a check-in in the evening, and visits keep the order of the trip's items between their timed neighbours. On a day with a ride it also stands on the side of the ride it is closer to: after landing and picking up the car, or before returning the car and leaving.
- A visit with a stop and without a start date is for any day at that base (`isOpenVisit`). It shows where one arrives there and has no ways until it is dragged or edited onto a day. Without a stop as well it is an idea.
- The ways lead from the base of the night before through the visits to the base of the next night, in a straight line. On a day of travel by road they start at the base that is left; with a ticket, a train, a ferry or a plane the visits belong to the end of the ride they are closer to. After a ride they start where it ends, and after a check-in at the base. Ways shorter than 500 m or longer than 250 km are not shown.
- On the map a dashed line in a colour of its own (`--line-visit`) links every visit to its base (`visitLinks`). When a day is shown, its visits have their ways in the same colour instead. The way between an airport or a station and the base is drawn for every day; on the shown day it leads through the visits.
- The road of one day's round is computed only when somebody asks for it (`POST /maps/route`, [maps.md section 4](maps.md#4-map-services-and-their-ports)). It is one request for the whole round and is never stored in the trip.
- A stop with 0 nights is no base. It has no number and shows among the visits of its day and between the bases of the route. New visits never become stops.

1. The stops are in travelling order. A stop has a place, the nights spent there (0 to 365, 0 for passing through), a note, and optionally a fixed arrival date, an arrival time and a departure time.
2. Arrival and departure dates are derived on every read (`domain/services/schedule.py`) and never stored: the first stop is reached on the start date, a stop is left after its nights, and the next one is reached after the `days` of the leg between them. Inserting a stop or changing its nights therefore moves every later date.
3. A fixed arrival date wins over the derived one, and the dates after it follow from it. The difference is reported as a hint (section 8) and nothing is adjusted silently.
4. Without a start date and without a fixed arrival, the first dated item, such as a booked flight, begins the trip, and the stops are counted from it.
5. The first and last day of the trip span the start date, the end date, all stops and all dated items.
6. A new order (`PUT /trips/{id}/stops/order`) names every stop exactly once, otherwise the answer is 422.
7. Deleting a stop keeps what was planned there; the items stay in the trip without a stop.
8. A place is a value copied into the trip (`domain/value_objects/place.py`): name, coordinates rounded to six decimals, address, country code, time zone and, for a search result, the provider with its id. Nothing is looked up again later, so a trip does not change when a provider's data does.
9. A location of an item can be hidden on the map (`hidden` of the place), such as the airport at home. Its pin, its area and the lines to it are left out, also for a public link, and everything else stays. A base is always shown.

## 4 local times and time zones

1. Every planned date and time is a local wall time at its place, without an offset ([ADR 0010](../adr/0010-local-wall-times-plus-zone.md)). Never convert one to UTC. This includes `cancel_until` and the opening and check-in times. Moments of the app itself, such as when a trip was changed or a link expires, are UTC.
2. The server computes the IANA time zone of every place from its coordinates, offline, through `ITimeZoneLookup`. A client cannot set it. At sea there is no zone and the field is empty.
3. A start time is in the zone of the item's place, an end time in the zone of its end place, or its place when it has none; without a zone there, the zone of its stop applies (`item_zone`). The answers carry both as `start_zone` and `end_zone`.

## 5 legs

1. There is exactly one leg between two consecutive stops (`domain/services/legs.py`). After a change of the stops, a leg whose two stops still follow each other stays as it is, one whose stops do not is removed, and a new pair gets a straight one in the mode its first stop left with before, or `drive`.
2. A leg has a mode (`drive`, `ferry`, `train`, `flight`, `bike`, `walk`), points on the way, the days it takes (0 to 30), a note, a distance, a duration, a line and the source of these values:

   | Source | Means |
   | ------ | ----- |
   | `straight` | lines through the points; the distance is known, the duration is not |
   | `routed` | computed by the routing service |
   | `typed` | entered by a person; a missing distance is the straight one |

3. Only `drive`, `bike` and `walk` can be routed. The values of the other modes are typed.
4. Saving a leg with a distance or a duration makes it `typed`. Saving it without either makes it straight again, unless it is `routed` and neither its mode nor its points changed. A client that only changes the note of a typed leg therefore has to send its values again.
5. When a stop moves, its legs become straight and are routed again; a typed one keeps its values and only its line is redrawn.
6. Every save of stops or legs routes straight legs that can be routed, at most ten in one request. `POST /trips/{id}/route` does the same on request, for example after a service was set up or a quota was used up.
7. Routing never blocks a change. The leg stays straight, the change is saved, and the answer `{trip, problem}` says why: `limit` (a limit of the instance or the provider's quota), `no_route`, `unavailable`, or null when nothing went wrong or no routing service is set up.

## 6 items

1. An item is something planned: it has a kind, a title, a finer type, an optional stop, a place and an end place, dates and times, a note, a link (http or https), the details of its kind, a booking and documents. Without a start date it is an idea, unless it is a visit at a stop (section 3).
2. The kinds with their types and details are in `domain/services/item_details.py`, which refuses an unknown type, an unknown detail and a value of the wrong shape with 422:

   | Kind | Details |
   | ---- | ------- |
   | `stay` | check-in from and until, check-out until, guests, rooms |
   | `rental` | company, vehicle, insurance, distance limit |
   | `activity` | opening hours, duration in minutes |
   | `area` | a radius around the place, or a drawn shape of 3 to 500 corners |
   | `transport` | operator, number, seat |
   | `food`, `note` | none |

3. The end place is where a rental is returned or a ferry, train or flight arrives.
4. A time needs its date, and an end date needs a start date. An end before the start is allowed and reported as a hint.
5. `PUT /trips/{id}/items/order` orders the items it names among the places they already hold, so a client can order some of them without naming the rest. It clears their positions on their days (section 3), so that the new order shows there as well.

## 7 bookings and costs

1. An item without a booking needs none. A booking has a status (`to_book`, `booked`, `cancelled`), where it was booked, the confirmation number, a price with an optional currency, what is paid (`unpaid`, `deposit`, `paid`), until when cancelling is free, and a contact.
2. `GET /trips/bookings` lists the bookings of all trips the person may open.
3. Costs are summed per currency (`domain/services/costs.py`), the trip's own currency first: the total, what is booked and what is paid. Cancelled bookings are left out. Nothing is converted, since an exchange rate would need a service and would change the sums every day.

4. Rides, rentals and stays are booked from the trip's Bookings tab, or at a place picked on the map or in the search, with a short form that names itself and fills in likely dates (`features/trips/bookings.ts`). Only a stay belongs to a stop, which follows from its dates until somebody picks another; a ride and a rental belong to none.
5. The dates of a booking are facts and the nights of a stop are a plan. Neither changes the other: a difference is a hint (section 8), and the web app offers the change that settles it.
6. A ride whose type, day and locations fit a leg is shown as the ticket of that leg. Any other ride that ends or starts more than 5 and at most 250 km from the stop of that night gets the way between the two shown, such as from the airport to the first stop. Both are derived on display (`features/trips/rides.ts`) and never stored, so an airport needs no stop of its own.
7. The way back is a second ride with the same confirmation number and without a price, since a booking belongs to one item.

8. A hotel booked for nights at no stop brings its own stop (`newStopFor`): the form selects it in the field for the base, with the nights and the name of the booking. It is not offered when it would move stops that are already planned, nor while a stop has no date. A hotel within 10 km of a stop that is left on the day it begins belongs to that stop instead, and the hint offers the missing nights. The web app adds the stop first and then the booking, as two changes. This holds for a new stay and for the next edit of one without a stop, and choosing another base or none turns it off. The same field lets a stay replace its stop (`isAtStop` tells whether it already has): the stop moves to the stay, takes its name and keeps its nights. From then on it follows a new name or location given in the form of the stay. Such a night shows only the base and not the stay a second time.
9. A trip with an end date fills in more: a hotel begins on the first open night, and the ride after the first one is on the last day.

## 8 hints

`domain/services/checks.py` compares the parts of the plan on every read. A hint is only shown; it never blocks or changes anything. Items whose booking is cancelled are ignored. Hints carry a kind and the ids they are about, and the frontend words them.

| Hint | When |
| ---- | ---- |
| `arrival_too_early`, `arrival_gap` | a fixed arrival lies before or after the derived one |
| `night_without_stay` | a stop has nights no stay covers; a stay without dates at that stop covers all of them, and a stay planned at another stop none; one hint per stop |
| `night_without_base` | the trip has an end date and nights before it after the last stop is left, or from the start without any stop; nights with a stay are left to `stay_without_place` |
| `beyond_end` | a stop or a dated item lasts longer than the end date; one hint, for the latest |
| `stay_beyond_place` | a stay has nights outside those of its stop; without a stop of its own it belongs to the one it shares the most nights with |
| `stay_without_place` | no stop covers any night of a dated stay |
| `stays_overlap` | a stay starts before the one before it ends |
| `rental_ends_early` | a rental ends before the last stop is left |
| `arrival_after_check_in` | the arrival time at the stop is later than the end of check-in |
| `cancellation_passed` | free cancellation ended while the item still waits to be booked |
| `leg_too_long` | driving a leg takes longer than the trip's limit |
| `ends_before_start` | an item ends before it starts; a transport that only seems to on the clock of the same day is fine, since it may cross time zones |

## 9 roles and members

1. A member is a person or a group with a role, and a stronger role includes the weaker ones:

   | Role | May |
   | ---- | --- |
   | `viewer` | read everything in the trip except its public links, export it, leave it, and duplicate it with `write:trips` |
   | `editor` | also change the trip's own fields, stops, legs, items, lists and photos, move its dates, import GPX and confirm drafts |
   | `owner` | also manage members and public links and delete the trip |

2. The effective role is the strongest one a person holds directly or through a group (`domain/services/access.py`). Somebody without a role gets 404 `TripNotFoundError`, the same as for an unknown id, and a member whose role is too weak 403 `TripRoleError`.
3. A person is invited and sees the trip only after accepting. Until then the invitation shows its title, its dates, the role and who invited them. A group is a member at once, for everybody in it now and later.
4. At least one person who accepted stays a direct owner. Demoting, removing or leaving as the last one answers 409 `LastOwnerError`. A group as owner does not count, because it may be empty.
5. A membership through a group cannot be left alone (422); it ends with the group's membership or by leaving the group.
6. A trip has a `visibility`: `private`, for its members only, or `instance`, open to everybody who is signed in. Only an owner changes it (403 `TripRoleError` for an editor who sends another value); an update without it keeps it. A draft of an AI agent is never open before a person confirms it.
7. Somebody who is no member of an open trip is a visitor: `role` is null, and they read, export and, with `write:trips`, duplicate it, but every change answers 403. `view_of` in `access.py` gives them a copy without confirmation numbers, prices, contacts, cancellation deadlines, documents, draft items, public links and open invitations, and the answer has no hints. They read the cover and the photos, but no document (`TripFileAccess`). Notes stay readable. The copy must never be saved, so a use case that changes a trip loads it with `TripEditor.read` or `open`, which know members only, and only pure reading uses `TripEditor.view`.
8. `GET /trips/open` lists the open trips of others, without archived ones and those the person is invited to. The trips page shows them in a group of their own; the home page, the bookings and the reminders never include them.
9. The privacy settings (`/settings/privacy`, readable by every signed-in user, written with `write:settings`) hold what a new trip starts with (`default_trip_visibility`, `private` on a fresh instance) and whether owners may choose (`users_may_change_visibility`, on). An imported or duplicated trip gets the default too. While owners may not choose, a trip gets the default when it is created. Saving the details of an existing one closes it where the default is `private` and never opens it. Changing the settings never rewrites the trips that exist.

## 10 public links

1. An owner may create links that open the trip without an account while the feature switch `public_links` is on; it is off by default, and creating a link then answers 403 `PublicLinksDisabledError`. A link may expire and can be revoked at any time. Only owners see the links of a trip.
2. `GET /api/v1/public/trips/{token}` answers the trip, and `/{token}/map-sources` the map types to draw it on. Both need no session and set no cookie, are limited per client address, and the trip is sent with `no-store` and `noindex`. An unknown, expired or revoked link, a trip that is still a draft, and switched-off links all answer the same 404 `ShareNotFoundError`. Switching the feature off closes the existing links without deleting them.
3. The answer has a schema of its own (`PublicTripResponse`), so a new field of a trip never becomes public by accident:

   | Shown | Only when the link includes it | Never |
   | ----- | ------------------------------ | ----- |
   | title, description, status, dates, currency; stops and legs with places, times and lines; items that are no drafts with title, kind, places, times and link | the status of bookings (`include_bookings`); prices and totals (`include_costs`) | notes of stops, legs and items, details, confirmation numbers, contacts, documents, photos, the cover, lists, members, hints |

4. No file is reachable through a link.
5. The page is `/shared/trips/<token>`. The token is the secret, so nginx sends `noindex` and a referrer policy without the path for it, and the page must not load anything that would pass the address on. `robots.txt` leaves these pages fetchable on purpose, because a crawler sees `noindex` only when it may open them.

## 11 lists, documents and photos

1. A list is a packing list (`packing`) or a to-do list (`todo`). A change replaces the whole list; an entry named by its id keeps it, blank entries are dropped, and the order sent is the order kept.
2. Documents belong to an item and are images or PDFs. Photos belong to the trip, are images, and may name a day and a caption.
3. A person may attach a file they uploaded themselves or one the trip already holds; any other id answers 404 as if it did not exist (`application/services/files.py`). Who may read the files is in [file-storage.md section 1](file-storage.md#1-the-port).

## 12 reminders

1. The nightly jobs look at every trip that is `planned`, not archived and no draft (`send_reminders.py`), and remind of a free cancellation that ends within 3 days, something still to book that starts within 14 days, and a check-in tomorrow. The present day is the one at the place of the item. Draft items and cancelled bookings are skipped.
2. A reminder goes out once per item, kind and day: `trip_reminders` remembers it for 400 days. A changed date is a new reminder.
3. Each is published as the webhook event `trip.reminder` and mailed to the owners and editors, members of groups included, who are active and keep `reminders_by_mail` on in their profile, which it is by default. All reminders of a trip arrive in one mail.
4. The claim is committed before the mail is sent, so a crash never sends a mail twice; a mail that fails is logged and not repeated.

## 13 import, export and duplicating

1. `POST /trips/{id}/import-gpx` appends the points of a GPX file as stops: its waypoints, or else its route points, or else the first and last point of its tracks. At most 10 MB and 200 points are read. A file with a document type or entity declaration is refused before parsing, like any other broken file (422 `InvalidGpxError`).
2. `GET /trips/{id}/export.gpx` holds the stops and every item with a place as waypoints and the legs as a track.
3. `GET /trips/{id}/export.ics` holds the stops as events over whole days and every dated item that is not cancelled, with its times in the zone of its place, or over whole days when it has no time. An item with an end date but no end time lasts until the end of that day.
4. `POST /trips/{id}/duplicate` makes a new trip of the caller with the status `idea`: the route, the items and the lists with all entries open. Members, links, photos, the cover, documents and everything about bookings stay with the original. A start date moves all dates of the copy.
5. `GET /trips/{id}/export.tri` is what the web app offers as the export: a zip archive with media type `application/vnd.tripmaker.trip+zip` (`trip_archive.py`) that holds the trip file as `trip.json` and the cover, the photos and the documents under `files/`. The files may have 500 MB together (413 `FileTooLargeError`). Whoever sees the trip may export what they see, so a visitor's file has no document.
6. `GET /trips/{id}/export.json` is the trip file on its own, for scripts: the trip's own fields, stops, legs with their routed lines, items with their bookings, and lists. Every member may export it, as everybody who sees the trip sees the bookings. Members and public links are never in it, and neither are ids: an item names its stop by position, and photos, the cover and documents are named by their place in the archive, or left out of a trip file on its own. When all routed lines together have more than 200,000 points, they are left out.
7. `POST /trips/import` makes a new trip from a `.tri` file, or from a trip file on its own of at most 10 MB, and never changes an existing one. It needs `write:trips`, and the caller becomes the only member and the owner. The values pass the same checks and limits as typed ones, all lines together may have as many points as one line, time zones are derived again, no routing service is asked, and drafts of an AI agent arrive as confirmed items. Every file of the archive is stored like an upload: a picture is encoded anew and only a real PDF passes. Anything else is refused as a whole (422 `InvalidTripFileError`).
8. The format is `TripFile` in `adapters/inbound/api/schemas/trip_file_schema.py`, with `format` and `version`. A new optional field keeps the version. A change that older files would not pass raises it, and the reader for the older version stays.

## 14 live events

1. `GET /trips/{id}/events` is a stream of server-sent events: `ready` once connected, and `change` with the new version whenever the trip was saved. An event carries no content; the client loads the trip when the version is newer than its own.
2. The channel is Redis pub/sub (`adapters/outbound/external/live_updates.py`). Each process holds one subscription to all trips and hands every event to the streams that wait for it, so an open page costs no connection of its own. The stream sends a ping every 20 seconds and holds no database connection while it waits. Before every event and once a minute it checks that the person is still signed in with the same rights and may still open the trip, and ends otherwise. It also ends after 15 minutes, and the browser connects again.
3. A failure to publish is logged and never fails the change. After every reconnect a client loads the trip once, because it may have missed an event.

## 15 drafts of AI agents

1. A trip or an item an agent created is a draft ([mcp-tools.md section 3](mcp-tools.md#3-read-tools-and-draft-tools)). Members see it like any other, marked as a draft.
2. `POST /trips/{id}/items/{item_id}/confirm` accepts one draft item as it is, and saving it in the web app accepts it too. `POST /trips/{id}/confirm` accepts the trip with all its items. `DELETE /trips/{id}/drafts` removes every draft item and leaves what people planned.
3. A draft trip is not reminded of and cannot be opened through a public link, and draft items are left out of both.

## 16 accounts, their export and their deletion

1. Deleting accounts and the export of a person's data live in the trips package (`accounts_router.py`), because they depend on the trips; Platform must not import them.
2. `GET /users/me/export` answers what the app holds about the signed-in person as one JSON file, with every trip they are a member of. Of the other members it names only the display name and the role, and of files it gives the number of documents and the captions of photos.
3. When an account is deleted, by an administrator or by its owner, each trip decides on its own:
   - a trip with another person as its owner only loses the member;
   - a trip the person owns alone passes to the editor who accepted and has been a member the longest, or else to the oldest account in a group that may edit it; the heir must be active and no service account;
   - a trip nobody else may edit is deleted.
4. `GET /users/me/deletion-impact` lists what will happen by title. An administrator deleting somebody else (`GET /users/{id}/deletion-impact`) sees only the numbers, since the trips are private, and only for an account they may manage.
5. A person deleting their own account types their e-mail address and confirms with the password or a passkey. The system user and the last account that can manage users cannot be deleted (409 `LastAdministratorError` for the latter).
6. The avatar and the person's API keys go with the account. The entries of the security log that name them are removed, and one entry without a name records that an account was deleted.
