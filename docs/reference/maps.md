# maps

The map types an instance offers and the outside services for searching places, computing routes and finding places nearby. The trip rules that use them are in [trips.md](trips.md). The concept is in [CONTRIBUTING.md section 1](../CONTRIBUTING.md#1-architecture-in-one-page).

- [1 two kinds of outside contact](#1-two-kinds-of-outside-contact)
- [2 map types](#2-map-types)
- [3 the seed](#3-the-seed)
- [4 map services and their ports](#4-map-services-and-their-ports)
- [5 cache and limits](#5-cache-and-limits)
- [6 errors](#6-errors)
- [7 attribution](#7-attribution)
- [8 browser rules and the content security policy](#8-browser-rules-and-the-content-security-policy)
- [9 usage policies](#9-usage-policies)
- [10 testing](#10-testing)

## 1 two kinds of outside contact

1. The browser loads styles, tiles, fonts and sprites of the active map types straight from their providers. That is the only thing it loads from another host.
2. Everything else, searching, reverse geocoding, routing and places nearby, is a call of the backend, through one class, and works only with a service chosen for it. Searching is on from the start, through the public Photon server; the others wait for an administrator. An instance without any service is fully usable: stops are set on the map or by coordinates, legs are straight lines, and distances can be typed.

## 2 map types

1. A map type is a row of `map_sources` (`MapSource` in `domain/entities/map_source.py`), managed under `/api/v1/web/maps/admin/sources`: `read:settings` to see all of them, `write:settings` to change them. Every signed-in person reads the enabled ones at `/maps/sources`.
2. Its kind decides what the address is, and `validate_map_source` refuses anything unusable with 422 `InvalidMapSourceError`:

   | Kind | Address |
   | ---- | ------- |
   | `style` | a MapLibre style document |
   | `raster` | an XYZ template with `{z}`, `{x}` and `{y}` |
   | `wms` | a GetMap address with `{bbox-epsg-3857}` |
   | `pmtiles` | a PMTiles archive |

3. Every address is https. A second address for the dark theme is optional.
4. The role is `base` or `overlay`; a style is always a base map. At least one enabled base map stays: disabling, deleting or turning the last one into an overlay answers 409 `LastBaseMapError`. The first enabled base map in the order is the default for everybody who has not picked one, and a person's last choice is kept as `map_source_id` in their profile.
5. An address may contain `{key}`, which is replaced by the type's own key. That key reaches every browser that shows the map, public trip pages included, so it is stored in plain text and must be one the provider meant for browsers, restricted to the instance's domain where the provider allows it.
6. `allows_offline` says whether the provider permits keeping map content on a device. It is off unless an administrator who has read the provider's terms sets it, and code that stores map content must respect it.

## 3 the seed

1. The first start fills the empty table (`src/bootstrap/map_seed.py`): the OpenFreeMap styles Streets (with a dark variant), Bright and Light, and the raster tiles of OpenStreetMap, which are not allowed offline.
2. The seed runs only while the table is empty. Later changes of the defaults never touch an existing instance.

## 4 map services and their ports

1. The ports are in `ports/outbound/map_services.py` ([ADR 0009](../adr/0009-map-services-behind-ports.md)): `IGeocoder` (search and reverse), `IRouter`, `IPlaceFinder`, and `IMapServiceFactory`, which builds the chosen adapter from the settings. `ITimeZoneLookup` belongs there too, but works offline.

   | Provider | Search | Routes | Places nearby | Adapter |
   | -------- | ------ | ------ | ------------- | ------- |
   | openrouteservice | yes | yes | yes | `openrouteservice.py` |
   | Photon | yes | no | no | `photon.py` |
   | Valhalla | no | yes | no | `valhalla.py` |

2. The `map_services` settings section names one provider for each of the three, `photon` for searching and `none` for the others by default, plus the addresses, the openrouteservice key and the limits. A new openrouteservice address asks for the key again, so a stored key never goes to a server it was not entered for. The key is encrypted at rest and never returned; the answer only says whether one is set. Photon starts with the address of its public server (section 9). Valhalla has no default address, since it is meant to be self-hosted or agreed with whoever runs it.
3. Adapters share `map_http.py`: a timeout, no redirects, a User-Agent that names the software and its project page but neither the instance nor its operator, and the translation of failures into domain errors. A key travels in a header, never in the address. Because an administrator enters the addresses, every request passes the webhook target guard ([admin-area.md section 5](admin-area.md#5-webhooks)): a service on the private network is fine, while loopback and link-local addresses and the stack's own services are refused. A self-hosted service on the same host therefore needs an address other than `localhost`.
4. `MapServices` (`application/services/map_services.py`) is the only caller of the ports. Never call an adapter around it, or the call escapes the cache and the limits.
5. The routes are `/maps/search`, `/maps/reverse`, `/maps/places` and `/maps/route`; routing happens through the legs of a trip ([trips.md section 5](trips.md#5-legs)), and `/maps/route` answers the road through 2 to 25 points by car, by bike or on foot without storing it, for the round of a day. `/maps/capabilities` says which services are set up, so the frontend hides what would not work. A place search covers a point or the line of a leg.
6. To add a provider: read its usage policy (section 9), write the adapter with an injectable `transport`, add the value to the settings entity and to the factory, add its credit in `application/services/map_credit.py`, name it in the privacy draft (`platform/domain/services/privacy_draft.py`), and test it with recorded answers.

## 5 cache and limits

1. An answer is cached in `map_answers` for one day under a hash of the normalised request, shared by everybody on the instance. The table holds no information about who asked. The short time spares repeated requests during planning without building up a copy of the provider's data; expired rows go with the nightly purge, and so do the daily counts of `map_usage` after a month.
2. Two limits stand before every request that leaves the instance: `requests_per_day` for the whole instance and all three services together, counted per UTC day in `map_usage`, and `user_requests_per_hour` for one person. While both are set, one person also gets at most 80 percent of the day, so somebody else can still ask. 0 lifts a limit. The defaults are in `MapServiceSettings`.
3. A request is counted before it is sent, because a failed one uses the provider's quota as well. A cached answer is never counted.
4. The limits count requests. They are a guard of this app and not a statement about any provider's plan, so whoever enters a key sets them to what their plan allows.
5. Search as you type must wait for a pause in typing and for at least three characters, which the backend demands as well.
6. `GET /maps/admin/usage` answers today's numbers. `POST /maps/admin/test` asks one of the services past the cache and counts like any other request.

## 6 errors

| Situation | Answer |
| --------- | ------ |
| no provider chosen | 400 `MapServiceMissingError` |
| a limit of the instance is used up | 429 `RateLimitedError` with `Retry-After` |
| the provider refuses the key, is out of quota, has an address the guard refuses, answers nonsense or does not answer | 503 `MapServiceError` |
| there is no route between the points | 422 `NoRouteError`, only for the codes with which a provider says so; any other refusal is a `MapServiceError` |

1. A spent quota only means that something is not available for a while. The app never switches to another provider or a paid plan by itself, and it has no way to buy anything. Whether the plan behind a key can cause costs is between the operator and the provider.
2. A failing service never blocks saving a trip ([trips.md section 5](trips.md#5-legs)).
3. The answers use fixed messages of the app. The provider's own words are not passed on, and the key never appears in a message or the log.

## 7 attribution

1. Never hide, shorten or cover the attribution of a map, on a phone, in print and on public pages alike. An administrator must enter one for every map type except a `style`, whose document brings its own.
2. Wherever a search result, a computed route or places nearby are shown, the page names who computed them. The text comes from the backend as `credit`, in `/maps/capabilities` for what is asked right now and in every trip for what it holds, so no component spells it out. A routed leg stores its `provider` and a found place too, so their credit stays right after another service was chosen.
3. On a phone the planner's sheet lies over the lower part of the map. The page passes the covered height to `TripMap` as `padding`, which centres the map in what is left and lifts the attribution above the sheet.
4. Attribution text is written into the page as HTML by MapLibre, so it always goes through `safeAttribution`, which keeps text and web links only.

## 8 browser rules and the content security policy

1. `src/shared/map` is the only place in the frontend that imports MapLibre. It is loaded with the first map a person opens, and everything else uses its component and types.
2. The browser never calls a geocoding, routing or place search service, with or without a key.
3. `connect-src` and `img-src` allow any https host, so a new map type works without a new image, while `script-src` stays `'self'` ([ADR 0008](../adr/0008-relaxed-map-csp.md)). The renderer's worker is a file of the app itself. The policy is in `frontend/docker/nginx.conf`.
4. The referrer policy must never become `no-referrer` or `same-origin`: the tile servers of OpenStreetMap refuse requests without a referrer. Other sites receive only the origin, never a path.
5. Pages talk to the map through the props and events of `TripMap`: `markers`, `lines` and `areas` in, `select`, `pick`, `move` and `rest` out. `features/trips/mapContent.ts` turns a trip into them, so a page never handles a MapLibre object. With `still` it is a picture without controls, as on the card of the next trip on the home page; its credit stays.
6. A person can keep a trip on the device (`features/trips/offlineTrips.ts`) and, where the map type sets `allows_offline`, the map around its route (`src/shared/map/offlineTiles.ts`). One download stops at 2,500 tiles or 45 MB. Both lie in caches whose names start with `offline-`, which signing out deletes, and so does somebody else signing in on the device. An expired session keeps them on purpose, so a traveller without a connection does not lose the plan; a session ended on purpose deletes them ([auth.md section 2](auth.md#2-sessions-and-csrf)). The copies are not encrypted: whoever can unlock the device can read them without signing in. The copy can be read but not changed.

## 9 usage policies

1. Read the provider's current usage policy before adding a map type to the seed or a service to the code, and check four points: whether an app like this may use it at all, the limits, whether answers and tiles may be kept and for how long, and the attribution. When a point cannot be confirmed, choose the cautious side and say so in the pull request.
2. Never load tiles in bulk or ahead of what a person looks at, unless the provider allows it (`allows_offline`).
3. openrouteservice: its current quotas, whether its plan is free, and its terms for keeping answers could not be verified when this was written. The operator must confirm the plan of their key and set the limits of section 5 accordingly, and nothing in the app or its texts may promise that the service is free.
4. Photon: the public server photon.komoot.io, read on 2026-12-28, is free and needs no key. It allows projects with very occasional searches and asks everybody else to host their own, throttles heavy use without naming a number, and guarantees no availability. It offers search as you type and says nothing about keeping answers. The pause in typing, the cache and the low default of `requests_per_day` keep an instance within that; a busy one should host Photon itself. Never replace it with the public Nominatim server, whose policy forbids search as you type.
5. The public server of Valhalla has rules of its own, which is why the app suggests no address.

## 10 testing

1. No test calls an outside service. The integration tests swap `get_map_service_factory` and `get_time_zones` for fakes (`tests/integration/conftest.py`), and a test of an adapter hands it a recorded answer through the `transport` its constructor takes.
2. Frontend specs mock the `api/` modules, and a spec never loads MapLibre itself.
