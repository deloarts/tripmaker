---
name: frontend
description: Any work in frontend/, or a full-stack Tripmaker change that touches the UI. Load before editing Vue components, stores, the API client or generated types, and whenever a backend API change needs a matching frontend update.
---

# Tripmaker frontend conventions

Every frontend rule is documented in `docs/reference/` (`docs/CONTRIBUTING.md` sections 4 and 5
explain the concepts). Read the parts that apply before writing code:

- Folder layout: `architecture.md` section 6. New feature module: `recipes.md` section 5. New
  admin settings field: `recipes.md` section 6; read the existing settings tabs in
  `src/features/admin-settings/` first.
- Code style, API calls and types, styling and the look (OpenVue, scoped CSS, `.p-dark`), i18n,
  stores and the session: `frontend-conventions.md`.
- The map (`src/shared/map/`: `TripMap`, layers, markers, source switcher, attribution): `maps.md`.
  jsdom has no WebGL, so unit specs mock `src/shared/map/`; map behaviour is checked in Playwright.
- Testing (real router, mocking the feature's `api/` module, no `.p-*` or `.mdi-*` selectors):
  `testing.md` section 2.
- Why OpenVue: `docs/adr/0005-openvue-ui-library.md`.

After a backend API change, the generated types in `src/core/api/generated/webSchema.ts` go
stale: run `make api` from the repo root (it exports the snapshot and regenerates the types; no
backend needs to run). Never edit `webSchema.ts` or `components.d.ts` by hand.

English (`en-GB`) is the only language for now, but the app is built for more. Every label goes
into a locale file (`src/core/i18n/locales/en-GB.ts` or the feature's `locales/en-GB.ts`), never
into a component, and dates, distances, durations and money are formatted through `Intl` with the
active locale.

## Before calling it done

Run the frontend gates and the specs you touched, as listed in `CLAUDE.md`, or `/test frontend`.
Never run prettier; match the single-quote, no-semicolon style by hand. If an existing test looks
wrong given your change, say so and ask before touching it.
