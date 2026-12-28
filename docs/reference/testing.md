# testing

How the two test suites are built and what a change should test. The concept is in [CONTRIBUTING.md section 6](../CONTRIBUTING.md#6-testing); running them is in [DEVELOPMENT.md section 6](../DEVELOPMENT.md#6-tests-and-gates).

- [1 backend](#1-backend)
- [2 frontend](#2-frontend)
- [3 what to test](#3-what-to-test)
- [4 browser smoke check](#4-browser-smoke-check)
- [5 browser flows](#5-browser-flows)

## 1 backend

1. `tests/conftest.py` sets the environment before anything imports the app: a throwaway SQLite file per process, throwaway keys, a Redis URL that is never contacted. With `ENV_FILE` set it backs off, and the integration fixtures refuse any database but SQLite.
2. bcrypt runs at its minimum cost in tests (`_fast_bcrypt`), since verification reads the cost from the hash.
3. `tests/integration/conftest.py` drops and creates the schema before every test, builds a fresh app with the in-process login throttle, replay guard and request rate limiter, and talks to it through `httpx.ASGITransport` on `https://testserver`, so the Secure cookie is sent back like in a browser.
4. Fixtures: `client` (anonymous), `visitor` (a separate browser that never signs in, for the public trip pages), `admin` (signed in as the system user, through `login_system`, which sets up its mandatory TOTP with a fixed secret and signs in with a code), `other_client` (a second browser), `make_user` (creates an account through the admin API), `planner` (the second browser signed in as an account that may create trips), `maps` (the fake map services, which count their calls) and `live` (the in-process channel of the live events). `trip_helpers.py` builds trips and sends changes with the right version. The `CSRF` header dict goes on every unsafe cookie-authenticated request.
5. WebAuthn cannot run without a browser and an authenticator, so `test_passkeys.py` swaps the verifier for a fake that checks the challenge round trip.
6. `tests/unit/test_migrations.py` applies the Alembic history to an empty SQLite file and compares the result with the models; CI also runs the history up and down on an empty Postgres.
7. The suite runs in parallel with `pytest -n auto`; each worker has its own SQLite file. Where the disk is slow, as under WSL, `TMPDIR=/dev/shm` keeps these files in memory and saves most of the time.
8. No test reaches the network. `get_map_service_factory`, `get_time_zones` and `get_live` are overridden with fakes in every app the fixtures build, and a test of a map service adapter gives its constructor an `httpx.MockTransport` with a recorded answer. A recorded answer holds no key and no personal data.

## 2 frontend

1. Vitest with jsdom; `vitest.setup.ts` stubs `matchMedia` and `ResizeObserver` for OpenVue.
2. MapLibre needs WebGL, which jsdom lacks. Mock the map component of `src/shared/map` in a view's spec, and test the functions around it on their own.
3. Mount views with the real router (memory history), i18n and OpenVue; mock the `api/` module of the feature, not axios.
4. Select elements by role, label, text or id. eslint refuses OpenVue's internal `.p-*` and `.mdi-*` classes in specs.
5. Every spy is restored and every mock's history cleared before each test (`restoreMocks`, `clearMocks`).

## 3 what to test

1. Every route: the happy path, the refusal without the permission or the role, and each domain error it can answer. A route that changes a trip is also tested with an old version.
2. Every security rule as its own test: lockouts, replay, escalation, CSRF, token narrowing, protected accounts, who may read a file, and what a public link leaves out.
3. Domain rules as unit tests without a database.
4. Frontend logic that can break silently: guards, stores, the login flow, helpers. Pure layout needs no spec.

## 4 browser smoke check

1. `npm run test:e2e` in `frontend/` runs `e2e/smoke/smoke.spec.ts` with Playwright inside the pinned `mcr.microsoft.com/playwright` image on the host network, on demand and not in CI. It signs in as the system user and the demo accounts of `make seed-dev`, visits every main page, the first trip with all its tabs included, on a desktop and a phone screen, and saves a full-page screenshot of each under `test-results/smoke/<screen>/<account>/` for a person to look through.
2. A test fails on an uncaught page error or on an API answer of 400 or more, except 401 before sign-in and the answers the app expects and handles itself, such as an unpublished legal page. Console errors and text that looks like an untranslated message key are collected in `issues.json` next to the screenshots.
3. It runs against a running stack: `E2E_BASE_URL` (default `http://localhost:5175`) and `E2E_API_URL` (default `http://localhost:3001`) name it, `E2E_ADMIN_PASSWORD` is the system user's `INIT__PASSWORD`, and `E2E_ANNA_PASSWORD` and `E2E_BEN_PASSWORD` are the demo accounts' passwords (default `anna-dev-password` and `ben-dev-password`, as `make seed-dev` sets them). A production build served by `vite preview` (with `VITE_API_URL` pointing at the backend and the backend's `DOMAIN` at the preview origin) is more reliable than the dev server, whose dependency cache can serve stale modules when two dev servers share `node_modules`.
4. The system user must use TOTP, so the test enrols it through the API on the first run against a database and keeps the secret in `node_modules/.cache/e2e-system-totp-secret`; after resetting the dev database, delete that file.

## 5 browser flows

1. `npm run test:flows` in `frontend/` runs `e2e/flows/`, on demand and not in CI. Each flow does what a person would: plan a trip, change it with two people at once, open a public link without an account, open documents, export and import, keep a trip on the device and read it without a connection, print, and plan with the keyboard alone. A flow that needs a mouse is skipped on the phone screen.
2. The flows create accounts and trips and change settings, so they belong on a throwaway stack, never on an instance somebody uses. The variables are those of section 4, except that the API is reached through `E2E_BASE_URL`. Service workers, which the offline flow needs, exist only on a production build served from `localhost` or over HTTPS.
3. `e2e/support/app.ts` holds what the flows share: `person` makes an account and signs it in, `Api` prepares data, and `guard` blocks every outside host and answers map styles and place searches itself, so no flow calls a real service.
4. A flow fails on an uncaught page error and on an answer of 500 or more.
5. `E2E_CHROMIUM` names a Chromium that is already installed, for a run outside the Playwright image.
