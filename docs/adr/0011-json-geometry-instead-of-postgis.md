# 0011 geometry is stored as JSON instead of in PostGIS

- Status: accepted
- Date: 2026-12-27

## context

Places, route lines and drawn areas are geometry. PostGIS would store and query them natively, but the app asks no spatial question of the database: a trip is loaded as a whole and drawn. PostGIS would also need another Postgres image, one that Ark's dumps and restore tests have to match, and the tests run on SQLite, which has neither.

## decision

A place is a JSON object on its row, and a line or an area is a JSON list of `[longitude, latitude]` pairs. The few computations the app needs, distances, path lengths and simplifying a line, are plain functions in `trips/domain/services/geo.py`. Lines are simplified before they are stored, and the number of points is limited.

## consequences

The stock Postgres image is enough, the models are the same on SQLite and Postgres, and an export holds the geometry as it is. A search such as "all trips near this point" would read every trip; should such a feature come, it is a reason to look at PostGIS again.
