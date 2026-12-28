# 0009 map services sit behind ports with swappable providers

- Status: accepted
- Date: 2026-12-27

## context

Searching an address, computing a route and finding hotels near a stop need outside services. The free ones have quotas, terms and availability that may change at any time, an operator may prefer to host Photon or Valhalla, and an instance must stay usable without any of them. Called from the browser, such a service would need its key there and could not be cached or limited for the instance as a whole.

## decision

The application knows three ports, `IGeocoder`, `IRouter` and `IPlaceFinder`. The adapters are openrouteservice for all three, Photon for geocoding and Valhalla for routing. An administrator picks a provider for each in the admin area, and may switch each off with `none`. Searching starts with the public Photon server, which needs no key, so that a new instance can be searched at once; the other two start with `none`. All calls go through one class, `MapServices`, which answers from a short-lived cache, counts what leaves the instance and stops at a limit per day and per person. The browser never calls a provider.

## consequences

Switching a provider is a setting, and adding one is an adapter and a value. A spent quota or a broken service leads to a clear answer and never blocks saving a trip: legs stay straight lines, and distances can be typed. The instance has one place where usage policies are kept. The backend carries the traffic and sees every search, and the limits count requests, not what a provider's plan makes of them, so the operator has to match them to the plan of their key.
