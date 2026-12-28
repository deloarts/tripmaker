# developing

How to run Tripmaker on your machine, test it and change its database schema.

- [1 prerequisites](#1-prerequisites)
- [2 install dependencies](#2-install-dependencies)
- [3 configure the environment](#3-configure-the-environment)
- [4 run it](#4-run-it)
- [5 database migrations](#5-database-migrations)
- [6 tests and gates](#6-tests-and-gates)
- [7 datetime and async rules](#7-datetime-and-async-rules)
- [8 renaming the product](#8-renaming-the-product)

## 1 prerequisites

Python 3.13 with Poetry 2.4, Node 22 with npm, and Docker with the Compose plugin for Postgres and Redis. VS Code users open `tripmaker.code-workspace`, which brings the launch configurations, tasks and recommended extensions.

## 2 install dependencies

```bash
make setup
```

This copies `.env.dev.example` to `.env.dev`, installs the backend with Poetry into a Python 3.13 virtualenv in Poetry's user cache (`~/.cache/pypoetry/virtualenvs`; `poetry env info -p` prints the path, and VS Code picks it up through the Python extension's Poetry support), installs the pre-commit hooks and runs `npm ci` in `frontend/`.

## 3 configure the environment

The backend reads its settings from environment variables, with `__` separating nested keys (`DATABASE__URL`). `ENV_FILE` names a file to read them from; the dev commands set `ENV_FILE=../.env.dev`. `.env.dev` points at the dev compose services on `DEV_BIND` (127.0.0.2, this machine only; Docker's ports on 127.0.0.1 do not answer under WSL with mirrored networking, and macOS needs 127.0.0.1), turns on `DEBUG` (plain-http cookies, the API docs under `/docs`) and `MIGRATE_ON_STARTUP`. Every setting is documented in `.env.example` and in `backend/src/platform/infrastructure/config/settings.py`.

## 4 run it

```bash
make infra          # Postgres on :5435, Redis on :6381 (off the default ports, so other dev stacks can run alongside)
make dev-backend    # uvicorn with reload on :3001, migrates the dev database on start
make dev-frontend   # Vite on :5175
make seed-dev       # once, after the first start: sample accounts
```

Sign in at http://localhost:5175 as `system` with the `INIT__PASSWORD` of `.env.dev`; the first sign-in sets up two-factor authentication, and the session ends 15 minutes after sign-in. `make seed-dev` prints the accounts it creates: anna, who may create trips, and ben, who is in no group and sees only what others share with him. The map types are seeded by the first start; searching places works at once through the public Photon server, while computing routes and finding places nearby stay off until a service is set up in the admin area ([reference/maps.md](reference/maps.md)). In VS Code, the "Backend (uvicorn)" launch configuration runs the backend under the debugger.

`docker compose -f docker-compose.dev.yml --env-file .env.dev up -d` runs everything in containers instead, with hot reload for both halves and Mailpit on http://127.0.0.2:8026 to catch outgoing mail (mail server `mailpit`, port 1025, no encryption).

Backups run in Ark, the shared backup sidecar ([OPERATIONS.md section 2](OPERATIONS.md#2-storage-and-backups)). Without `ARK_URL` the backend runs without them and the Storage and backup tab says so. `docker compose -f docker-compose.dev.yml --env-file .env.dev --profile ark up -d ark` starts a dev Ark on http://127.0.0.2:8087; set the `ARK_` lines of `.env.dev.example` in `.env.dev` and restart the backend. With the host dev loop Ark backs up the database only, as it cannot see the host's files folder. `--profile seaweedfs` starts a SeaweedFS for the `s3` store.

| Service | URL |
| ------- | --- |
| Frontend | http://localhost:5175 |
| Backend API | http://localhost:3001/api/v1 |
| API docs (debug only) | http://localhost:3001/docs |
| Health, readiness | http://localhost:3001/health, http://localhost:3001/ready |
| Postgres, Redis | 127.0.0.2:5435, 127.0.0.2:6381 |
| Mailpit (web, SMTP) | http://127.0.0.2:8026, 127.0.0.2:1026 |
| SeaweedFS (S3) | http://127.0.0.2:8334 |
| Ark | http://127.0.0.2:8087 |

## 5 database migrations

Every schema change is an Alembic migration in `backend/alembic/versions`. After changing a model:

```bash
cd backend
ENV_FILE=../.env.dev poetry run alembic revision --autogenerate -m "add trip table"
```

Read the generated file before keeping it, then apply it with `make migrate` (or restart the dev backend, which migrates on start). The rules for writing migrations, including the released-migrations-are-immutable rule, are in [reference/development-migrations.md](reference/development-migrations.md).

## 6 tests and gates

```bash
make test     # backend suite (parallel) and frontend unit tests
make gates    # ruff, mypy, the OpenAPI check, type-check, lint, i18n parity, API types
```

The backend suite needs no running services: it uses a throwaway SQLite file and in-process fakes for Redis and the map services, and refuses to run against anything but SQLite. One test file runs with `cd backend && poetry run pytest tests/integration/test_auth.py -q`, one spec with `cd frontend && npm run test:unit:run -- src/router/__tests__/guard.spec.ts`. More in [reference/testing.md](reference/testing.md).

`npm run test:e2e` in `frontend/` opens every main page of the running dev stack in a browser, on demand and not in CI ([reference/testing.md section 4](reference/testing.md#4-browser-smoke-check)). `npm run test:flows` uses the app like a person would, against a throwaway stack ([section 5](reference/testing.md#5-browser-flows)).

## 7 datetime and async rules

Every moment the app records, such as when a trip was changed or a session ends, is UTC. Take the current time from `now_utc()` in `shared_kernel/domain/services/clock.py`, never from `datetime.now()`; ruff's DTZ rules flag naive datetimes. Columns use `UtcDateTime`, which reads values back as timezone-aware UTC on every backend.

The dates and times of a plan are the exception: they are local wall times at their place, stored without an offset next to the IANA zone of that place, and are never converted ([reference/trips.md section 4](reference/trips.md#4-local-times-and-time-zones)).

Request handling is async end to end. Slow CPU work, such as bcrypt and image re-encoding, runs off the event loop (bcrypt through `anyio.to_thread`), and nothing in an `async def` may block on I/O; ruff's ASYNC rules catch the common cases.

## 8 renaming the product

The product is called Tripmaker, its technical identifiers use `tripmaker`, and users see the name of their instance. A fork that gives the product another name changes what this list names; `grep -rnE "tripmaker|tm_"`, ignoring case, finds the rest.

| Identifier | Where |
| ---------- | ----- |
| `DEFAULT_INSTANCE_NAME` | `backend/src/platform/domain/entities/settings.py`, `frontend/src/core/config/instance.ts` |
| `NAME`, the CSRF header value `tripmaker`, the `X-Tripmaker-Version` header, the token prefixes `tm_*` | `backend/src/platform/const.py`; the CSRF value also in `frontend/src/core/api/index.ts`, the prefixes also in the log redaction (`ring_buffer.py`) |
| the cookies `tripmaker_session` and `tripmaker_trusted_device` | `backend/src/platform/infrastructure/security/cookies.py` |
| the webhook header `X-Tripmaker-Event` and its User-Agent | `httpx_sender.py`; receivers may check the header |
| the key prefixes and channels in Redis (`tripmaker:`), the logger's name, the database's application name | the adapters under `backend/src` |
| the names of the MCP server and of the authentication realm, the `claude mcp add` command | `mcp/server.py`, `oauth_metadata.py`, `oauth_router.py`, the AI agents tab of the account page, [MCP_INTEGRATION.md](MCP_INTEGRATION.md) |
| the creator in exported GPX and ICS files | `gpx.py`, `ics.py` |
| `TRIPMAKER_*` variables, image names, the volume `ark-backups-tripmaker`, the database name `tripmaker` | the compose files, the env examples, `scripts/`, `backend/docker/`, `frontend/docker/`, `.github/` |
| package names and the workspace file | `backend/pyproject.toml`, `frontend/package.json`, `tripmaker.code-workspace` |

Once an instance exists, some of these cannot simply change. The HKDF info `tripmaker-secret-at-rest-v1` in `secret_box.py` is part of the encryption key: with another value every stored secret becomes unreadable, so it stays as it is, whatever the product is called. New cookie names sign everybody out, new token prefixes invalidate the issued tokens unless the old ones are still accepted, and a renamed volume or database has to be moved by hand.
