# Tripmaker

Tripmaker is a self-hosted web app for planning trips day by day, with an interactive map. The
day is what matters: where it is spent and what is planned on it (hotels, motels, hostels,
campsites, car rental, areas and sights to visit, food, transport) with its times, bookings and
costs. Travel only connects the days, and many days have none. This repo holds the Python 3.13 FastAPI backend (`backend/`, hexagonal layers, SQLAlchemy 2, async I/O)
and the Vue 3 + TypeScript frontend (`frontend/`, OpenVue 1, Pinia, MapLibre GL JS, Vite, Vitest).
It is built on the Cuisine project (`~/repositories/cuisine`): same platform package, app layout,
settings, infrastructure and styling.

The app is called "Tripmaker", but every instance can have a name of its own. Never spell the name
out in user-facing text; use the instance name setting. Technical identifiers use `tripmaker`
(`docs/DEVELOPMENT.md` section 8).

## Where the rules live

`docs/` is the single source of truth for conventions. This file only adds AI-specific
behaviour. The guides in `docs/*.md` explain concepts, and `docs/reference/*.md` holds the
exact rules (`docs/reference/README.md` indexes every file):

| Topic | Guide | Reference |
| ----- | ----- | --------- |
| Architecture, layers, where code goes, wiring | `docs/CONTRIBUTING.md` section 1 | `architecture.md` |
| Recipes: endpoint, field, domain error, permission, frontend feature, settings tab | `docs/CONTRIBUTING.md` section 2 | `recipes.md` |
| Trip rules: stops, plan items, bookings, times and time zones, trip roles, sharing | `docs/CONTRIBUTING.md` section 1 | `trips.md` |
| Maps: map sources, geocoding, routing, place search, caches, usage policies, attribution | `docs/CONTRIBUTING.md` section 1 | `maps.md` |
| MCP surface for AI agents | `docs/MCP_INTEGRATION.md` | `mcp-tools.md` |
| Backend conventions: use cases, permissions, DTOs and schemas, errors, logging | `docs/CONTRIBUTING.md` section 3 | `backend-conventions.md` |
| Persistence, the unit of work, column types | `docs/CONTRIBUTING.md` section 3.4 | `persistence.md` |
| Auth: sessions, TOTP, passkeys, tokens, the security log | `docs/CONTRIBUTING.md` section 3.5 | `auth.md` |
| File storage: images, documents, download headers, storage providers | `docs/CONTRIBUTING.md` section 3.6 | `file-storage.md` |
| Admin area: host and storage readings, branding, webhooks, banner, notices | `docs/OPERATIONS.md` | `admin-area.md` |
| Frontend conventions and i18n | `docs/CONTRIBUTING.md` sections 4 and 5 | `frontend-conventions.md` |
| Testing | `docs/CONTRIBUTING.md` section 6, `docs/DEVELOPMENT.md` section 6 | `testing.md` |
| Local setup, env, migrations | `docs/DEVELOPMENT.md` | `development-migrations.md` |
| Releases and CI | `docs/RELEASING.md` | `releasing-ci.md`, `releasing-github-setup.md` |
| Install, operations | `docs/INSTALLATION.md`, `docs/OPERATIONS.md` | |
| Why the code is shaped this way | `docs/adr/` | |

"Recipes" in the table are step lists for common code changes. When a rule you need is missing
from `docs/`, add it there, not here.

## Commands and what to run unprompted

Backend (from `backend/`):
- Tests: run only the tests written or touched this session, targeted:
  `poetry run pytest tests/path/test_x.py -q` (or `-k <name>`). The whole suite is
  `make test` from the repo root; run it only when asked.
- Gates: `poetry run ruff check src tests scripts alembic`,
  `poetry run ruff format --check src tests scripts alembic`, `poetry run mypy src scripts tests`
  (strict).
- After changing a route or schema: `poetry run python scripts/export_openapi.py`, then
  `npm run generate:api-types` in `frontend/` (`make api` does both; so does the
  `export-openapi` pre-commit hook).
- Dev server: `make infra` (repo root), then `make dev-backend` (:3001).
- Alembic: never run `alembic upgrade` against a real database unprompted; state the file path
  and revision instead. An authored but unapplied migration on disk is normal.

Frontend (from `frontend/`):
- `npm run test:unit:run -- <spec path>` for the specs you touched.
- Gates: `npm run type-check`, `npm run lint:check`, `npm run check:i18n`,
  `npm run check:api-types`. `npm run ci` runs them all with the unit tests.

## Don't

1. Never add a "Co-Authored-By" (or any AI) trailer to commit messages, and never commit or
   push unprompted; wait for an explicit ask every time.
2. Never break the layer rule (adapters → application → ports → domain, inward only), and never
   import SQLAlchemy, Pydantic or FastAPI in `domain/` or in `src/shared_kernel/`.
3. Never apply migrations to any database unprompted, and never point tests or dev scripts at a
   real database; tests use a throwaway SQLite file.
4. Never commit `.local/` or `.playground/`, and never change anything in `~/repositories/cuisine`
   from this project; it is a reference to read and copy from.
5. Never hand-edit generated files (`frontend/src/core/api/generated/webSchema.ts`,
   `backend/openapi/openapi.json`, `frontend/src/components.d.ts`).
6. Never change an existing test to make new code pass without flagging it first.
7. Never hardcode user-facing text, a language list, a date or number format, a currency or a
   distance unit. English (`en-GB`) is the only language for now, but adding one must only take a
   locale file and its registration.
8. Never call a geocoding, routing or place search service from the browser or from a test, and
   never add one without reading its usage policy (`maps.md`). Never hide the map's attribution.
9. Never run prettier in `frontend/`: match the single-quote, no-semicolon style by hand.
10. Never introduce Tailwind or any utility-CSS framework; use scoped CSS or OpenVue.
11. Never use `@media (prefers-color-scheme: dark)` in Vue components; OpenVue's variables and
    the `.p-dark` class handle theming.
12. Never reference plan points or decision ids (e.g. `D13`) or `.playground/` in code comments
    or docs: plans are local working artifacts; code and docs must stand alone.

## Writing style for comments and docs

Docstrings and comments are precise and human readable, never padded: normal sentences with
normal commas, no em dashes or dash-joined clauses, no bullet-style fragments. Say what the thing
does and why it exists, then stop. Full rule: `docs/CONTRIBUTING.md` section 8.

## Workflow

- `.playground/` (gitignored) is the planning hub: one folder per effort,
  `<topic>-<YYYY-MM-DD>/plan.md` with Goal, pinned Decisions, Findings and the implementation
  breakdown. Pinned decisions are settled; do not relitigate them without a new reason from the
  user.
