# 0007 a trip is one aggregate with a version check

- Status: accepted
- Date: 2026-12-27

## context

Several people edit the same trip, often at the same time. Most of its rules span the whole trip: reordering a stop replaces legs, changing the nights at one stop moves every later date, and the costs and hints read everything. A trip is also small, tens of stops and items rather than thousands. Saving parts on their own would need locks or merge rules to keep them consistent, and a silent "last write wins" would lose the work of a travel companion.

## decision

A trip with its stops, legs, items, lists, photos, members and links is loaded, changed and saved as one aggregate through one repository. It carries a `version`. Every change names the version it is based on, the update runs only while the stored version is still that one, and otherwise the answer is 409 `TripChangedError`. A successful change returns the whole trip in its next version, and the other open browsers are told through server-sent events that there is a newer one.

## consequences

Rules that span the trip are plain functions over one object and are tested without a database. The frontend replaces its copy with the answer instead of patching it. Two people changing different parts of a trip in the same second still collide, and the second has to repeat a small change on the current state. The whole trip travels with every change, which the limits on its size keep reasonable; lists of trips load without the geometry of the legs.
