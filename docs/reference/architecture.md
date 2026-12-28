# architecture

The layer rules of the backend, where new code goes, how it is wired, and the layout of the frontend. The concept is in [CONTRIBUTING.md section 1](../CONTRIBUTING.md#1-architecture-in-one-page); why there are no bounded contexts is in [ADR 0001](../adr/0001-hexagonal-without-bounded-contexts.md).

- [1 backend layers](#1-backend-layers)
- [2 packages](#2-packages)
- [3 where new code goes](#3-where-new-code-goes)
- [4 wiring](#4-wiring)
- [5 API surfaces](#5-api-surfaces)
- [6 frontend layout](#6-frontend-layout)

## 1 backend layers

1. `domain/` holds entities (dataclasses on `shared_kernel.domain.entities.base.Entity`), value objects, pure rule functions in `services/` and the errors. It imports nothing but the standard library and `shared_kernel`. No SQLAlchemy, Pydantic or FastAPI.
2. `ports/outbound/` declares protocols for everything the application needs from outside: repositories, the unit of work, the token service, the password hasher, the mail server, the image processor, the throttle and the replay guard.
3. `application/` holds the use cases, the services several use cases share (`login_session.py`, `security_audit.py`, `login_throttle.py`) and DTOs. It imports domain and ports, never an adapter or `infrastructure`.
4. `adapters/inbound/api/` exposes the use cases over HTTP: routers, schemas, the dependency providers, auth resolution, exception handlers and middleware. `adapters/outbound/` implements the ports.
5. `infrastructure/` holds technical building blocks the adapters use: settings, the logger, the security primitives (JWT, bcrypt, TOTP, WebAuthn, Fernet), the Redis client and the gunicorn configuration.

Dependencies point inwards only: adapters → application → ports → domain. The layering is enforced by review, not by an import linter.

## 2 packages

1. `src/platform` holds users, groups, auth, settings, the file storage, the legal pages, webhooks, mail, the agent call log and the MCP server. It never imports the trips package. What it has to name for it, such as the `write:trips` permission, the trip visibility of the privacy settings and the switch for public links, are plain values, and the trips package registers the rest through the hooks of [admin-area.md section 17](admin-area.md#17-what-platform-offers-the-trips-package).
2. `src/trips` holds trips, map types and the outside map services in the same four layers. It may import Platform's domain, ports, shared application services and the API and MCP building blocks (the session, `get_current_user`, `AgentTool`), and Platform never imports it. Its rules are in [trips.md](trips.md) and [maps.md](maps.md).
3. `src/shared_kernel` holds what both need without belonging to either: the entity base, the string enum and the UTC clock.
4. `src/bootstrap` is the composition root. It collects every package's models (`models.py`), routers and agent catalogues, seeds the defaults and runs the background work.
5. Where Platform needs something from the trips package, it offers a registration in its `deps.py` that `bootstrap/trips_hooks.py` calls: who may read a file (`register_file_access`), what the nightly purge removes (`register_retention_purger`), what a public id opens (`register_public_id_access`, `register_public_id_sources`) and further webhook events (`register_webhook_event`).
6. Deleting accounts and exporting a person's data depend on their trips, so these routes live in `src/trips` (`accounts_router.py`), although the accounts belong to Platform.

## 3 where new code goes

| New code | Goes to |
| -------- | ------- |
| A concept of a trip | `src/trips/domain/entities/` |
| A change to a trip | a method of the use cases in `src/trips/application/use_cases/trips/`, through `TripEditor` ([trips.md section 1](trips.md#1-the-aggregate-and-its-version)) |
| A geocoding, routing or place search provider | an adapter behind the ports of `src/trips/ports/outbound/map_services.py` ([maps.md section 4](maps.md#4-map-services-and-their-ports)) |
| A rule that decides something | a function in `<package>/domain/services/` |
| An action a user takes | a use case in `<package>/application/use_cases/<area>/` |
| A table | a model in `<package>/adapters/outbound/persistence/models/`, exported from its `__init__.py`, which `src/bootstrap/models.py` imports so Alembic sees it |
| A repository | its protocol in `ports/outbound/repositories/`, its implementation in `adapters/outbound/persistence/repositories/` |
| An endpoint | a router in `adapters/inbound/api/v1/`, included in `bootstrap/main.py` |
| A tool for AI agents | an `AgentTool` in the package's `adapters/inbound/mcp/catalog.py` ([mcp-tools.md](mcp-tools.md)) |
| A setting read from the environment | `platform/infrastructure/config/settings.py` and `.env.example` |
| A setting an administrator changes | a field on a section in `platform/domain/entities/settings.py` |

## 4 wiring

Use cases receive their dependencies in the constructor. `adapters/inbound/api/deps.py` builds them per request from a `Platform` object, which holds every repository on the request's session, and from cached process-wide adapters (token service, hasher, verifier). The Redis-backed throttle and replay guard are separate providers (`get_login_attempts`, `get_replay_guard`), so the tests can swap them. The trips package has its own `deps.py` on top of the same `Platform` object, where the live channel, the map service factory and the time zone lookup are separate providers for the same reason (`get_live`, `get_map_service_factory`, `get_time_zones`). `bootstrap/main.py` mounts the routers, the middleware and the lifespan (boot guard, dev migrations, the seeds, the storage mover, the backup loop, the webhook worker and the nightly jobs); no other module wires concrete classes.

Three inbound modules run outside of a request's dependencies and therefore open a session and build a repository themselves: the maintenance middleware, the privacy gate and the MCP server's call log. Nothing else may.

## 5 API surfaces

| Prefix | Authenticates with | For |
| ------ | ------------------ | --- |
| `/api/v1/auth` | nothing, or the session to log out | the login steps |
| `/api/v1/web` | the session cookie (or bearer header) | the frontend |
| `/api/v1/public` | nothing; the trips behind public links are rate limited per address | the login page's instance name, branding and language, the banner, the legal pages, the web app manifest, and trips opened through a public link ([trips.md section 10](trips.md#10-public-links)) |
| `/api/v1/pat` | a personal access token in `X-Api-Key` | the user's own scripts |
| `/api/v1/key` | an API key in `X-Api-Key` | other programs, when API keys are enabled |
| `/api/v1/mcp` | a PAT or API key carrying `use:mcp` in `Authorization: Bearer` | AI agents ([mcp-tools.md](mcp-tools.md)) |
| `/api/v1/oauth` | nothing, the client's credentials or a refresh token, per endpoint | hosted AI clients registering, exchanging codes for tokens and revoking them; the consent page lives in the web app ([auth.md](auth.md) section 8) |
| `/health`, `/ready` | nothing | container health checks |

## 6 frontend layout

| Folder | Holds |
| ------ | ----- |
| `src/core/api` | the axios instances, `webApi`, the generated schema and its `Schemas` alias |
| `src/core/stores` | the signed-in user, the layout and theme, the public instance info |
| `src/core/i18n` | the i18n instance, the registry of languages (`locales.ts`), the core locale files and the merge of the feature locale modules |
| `src/core/config` | the default instance name, the colour palettes and the theme presets |
| `src/app` | the navigation entries (`navigation.ts`) and the layouts: the app shell (header, sidebar, phone bottom nav), the sign-in shell and the guest shell of pages opened through a public link |
| `src/shared/components` | components several features use |
| `src/shared/api`, `src/shared/auth` | calls several features make, and the passkeys and remembered accounts that signing in and the account page share |
| `src/shared/map` | the map: the only place that imports MapLibre ([maps.md section 8](maps.md#8-browser-rules-and-the-content-security-policy)) |
| `src/features/<feature>` | `views/`, `components/`, `api/`, `locales/` and `routes.ts` of one area |
| `src/router` | the router, which collects every feature's `routes.ts`, and the guard |

A feature imports from `core` and `shared`. What two features need moves to `shared` instead of being imported from one of them. Two places may import from features:

- `src/app` and `src/router` put the features together, so they read a feature's routes and what decides who sees it, such as `ADMIN_PERMISSIONS`.
- `features/home` is the overview of the trips and shows them with the components, the list and the formats of `features/trips`. No feature imports from `home`.
