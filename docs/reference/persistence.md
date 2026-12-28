# persistence

Models, column types, repositories, the unit of work, the settings storage, and public ids with the resolver and the instance id. The concept is in [CONTRIBUTING.md section 3.4](../CONTRIBUTING.md#34-persistence).

- [1 engine and sessions](#1-engine-and-sessions)
- [2 models and column types](#2-models-and-column-types)
- [3 repositories](#3-repositories)
- [4 settings](#4-settings)
- [5 public ids, the resolver and the instance id](#5-public-ids-the-resolver-and-the-instance-id)

## 1 engine and sessions

1. `adapters/outbound/persistence/session.py` is the only place that builds an engine. On Postgres every connection starts with statement, lock and idle-in-transaction timeouts; on SQLite foreign keys are switched on per connection, so `ON DELETE` rules behave like on Postgres.
2. Sessions use `expire_on_commit=False` and `autoflush=False`. A repository flushes after its writes, so database-generated ids are available, and loads what it returns explicitly.
3. One request uses one session (`deps.get_db`), shared by every repository of the request through `Platform`.

## 2 models and column types

1. Every model inherits `Base`, whose metadata carries a naming convention, so constraints have the same names on Postgres and SQLite and migrations can address them.
2. Timestamps are `UtcDateTime`, which stores timezone-aware UTC and reads it back as UTC on SQLite too.
3. Lists and objects of Platform are `JsonType` (JSONB on Postgres, JSON elsewhere). The trips tables use plain `JSON` for places, points on the way, lines and item details, which are read and written whole and never queried ([ADR 0011](../adr/0011-json-geometry-instead-of-postgis.md)).
4. Secrets the app must read back are `EncryptedString` ([ADR 0004](../adr/0004-secret-encryption-at-rest.md)). A value no configured key can decrypt loads as `None` and logs an error.
5. Bytes are `LargeBinary` (bytea on Postgres).
6. Dates and times of a plan are plain `Date`, `Time` and zoneless `DateTime` columns, never `UtcDateTime` ([trips.md section 4](trips.md#4-local-times-and-time-zones)).
7. A new model is exported from `models/__init__.py`, or Alembic's autogenerate does not see it.

## 3 repositories

1. A repository maps rows to entities and back; nothing above it sees a model.
2. Repositories whose entity mirrors the model column by column inherit `_SimpleRepository` (`security_repositories.py`), which copies fields by name. Anything with enums, relations or derived fields maps by hand (`user_repository.py`).
3. A repository loads related ids in one extra query per call, never per row (a user's groups, a group's members).
4. Repositories never commit; the use case does, through the unit of work.
5. The trip repository loads and saves the whole aggregate and matches the children by public id. Its update names the version it is based on in the `WHERE` clause, which is what refuses the second of two changes made at the same moment ([trips.md section 1](trips.md#1-the-aggregate-and-its-version)).

## 4 settings

1. The admin settings are dataclasses, one per section (`domain/entities/settings.py`), stored as one JSON row per section in the `settings` table.
2. Reading merges the stored values over the dataclass defaults and drops keys the dataclass no longer has, so adding or removing a setting needs no migration. Renaming one does: a data migration has to move the value.
3. The mail password and the openrouteservice key are encrypted inside the JSON with the secret box; every other value is stored as is.
4. The `instance` row holds the instance's own id (`instance_id`), which is no admin section: `ISettingsRepository.instance_id` creates it on the first call and returns the stored one ever after, and the startup seed calls it (`bootstrap/seed.py`, `ensure_instance_id`). Two first calls at once agree, since the loser of the insert reads the winner's id.

## 5 public ids, the resolver and the instance id

1. A random `uuid4` is the public id of every row, whoever creates it.
2. `GET /api/v1/web/resolve/{public_id}` answers what a public id opens: `{kind, id, route}`, with the public id of the page's row and its frontend path, never an internal id. The port is `IPublicIdResolver` with `IPublicIdAccess` (`platform/ports/outbound/repositories/public_id_resolver.py`), the adapter `SqlAlchemyPublicIdResolver` (`platform/adapters/outbound/persistence/public_id_lookup.py`), which probes every registered table in one `UNION ALL` query, and the use case `ResolvePublicId`. The web app opens such links at `/r/<public id>` ([frontend-conventions.md section 3](frontend-conventions.md#3-styling-and-the-look)), which follows the answered route.
3. Each package registers its tables (`register_public_id_sources` with a `PublicIdSource` per table) and the read rule and page of each kind (`deps.register_public_id_access`) from the composition root, so Platform never imports the trips package (`bootstrap/trips_hooks.py`). A child row names the joins to its parent and resolves to the parent's page: a stop and an item resolve to their trip.
4. The answer applies the read rule of the kind it found: a trip opens for its members only. Whatever the user may not open answers 404 exactly like an unknown or malformed id, so resolving never reveals that a trip exists. A table that is not registered never resolves, nor does a kind without a rule; map types, lists, photos, members, public links and every Platform table are left out.
5. `instance_id` identifies the instance. It is created at first start, never changes (also not with a new domain), and the admin host reading shows it (`GET /admin/host`).
