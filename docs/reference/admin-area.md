# admin area

The backend behind the admin area: what each reading means, the branding and display settings, the map services, webhooks, mail, the banner and in-app notices, maintenance, retention, backups and the legal pages. Users, groups and the security settings are in [auth.md](auth.md); file storage itself is in [file-storage.md](file-storage.md). The operator view is [OPERATIONS.md](../OPERATIONS.md).

- [1 permissions](#1-permissions)
- [2 host](#2-host)
- [3 storage and backup](#3-storage-and-backup)
- [4 general settings](#4-general-settings)
- [5 webhooks](#5-webhooks)
- [6 banner](#6-banner)
- [7 in-app notices](#7-in-app-notices)
- [8 mail](#8-mail)
- [9 maintenance mode](#9-maintenance-mode)
- [10 retention and the nightly jobs](#10-retention-and-the-nightly-jobs)
- [11 backups through Ark](#11-backups-through-ark)
- [12 log viewer](#12-log-viewer)
- [13 feature switches](#13-feature-switches)
- [14 legal pages and the privacy statement](#14-legal-pages-and-the-privacy-statement)
- [15 consents](#15-consents)
- [16 maps](#16-maps)
- [17 what Platform offers the trips package](#17-what-platform-offers-the-trips-package)

## 1 permissions

1. Every reading and every admin section needs `read:settings`; every change needs `write:settings`. The tabs for users, groups, API keys and the logs need their own permissions ([auth.md](auth.md)).
2. The public surface (`/api/v1/public`) answers without a session: the instance info with branding and display defaults, the active banner, the sign-in background for the login page, the web app manifest, the legal pages, and trips opened through a public link with a rate limit of their own ([trips.md section 10](trips.md#10-public-links)).
3. Changes to webhooks, the banner, notices and every settings section land in the security log as `settings_changed`, with the section and the changed field names, never values. A change of a map type (section 16) is recorded the same way with the section `map_sources`, the action and the name of the map type, but never its address, which may hold a key.

## 2 host

1. `GET /api/v1/web/admin/host` reads the machine live through psutil and probes the database and Redis on every call; nothing is stored.
2. CPU, memory and disk are the container's view: inside Docker the disk reading is the volume the image runs on, the memory reading the host's unless the container has a limit.
3. A service that does not answer reports `down` with a short category (the exception's class name), never the raw message.

## 3 storage and backup

1. `GET /api/v1/web/admin/storage` reports the active store and whether it answers, the database size (and the largest tables on Postgres), file counts and bytes by kind, and the warnings. The stores, the storage switch and the check have their own routes under `/admin/storage` ([file-storage.md section 5](file-storage.md#5-the-storage-switch)), which the tab polls while a run is going; the backups have theirs under `/admin/backups` (section 11).
2. The one warning, from `src/platform/domain/services/storage_rules.py`: `files_on_database_host` (the `local` store, or `s3` reached as `seaweedfs`, `localhost` or a loopback address). The backups' own problems come from Ark and are shown with the backups.

## 4 general settings

1. The `general` section carries, besides the instance name and default language, the branding (`accent_color` as `#rrggbb` or empty, `login_background_file_id`) and the display defaults (`unit_system`, `date_format`, `time_format`, `first_day_of_week`). The enum values are in `src/platform/domain/value_objects/display.py`. `unit_system` (`metric` or `imperial`) is the default of the instance; each trip has a distance unit of its own.
2. The sign-in background is uploaded with `POST /files` like any image and its id saved in the section; saving refuses an id that is not a stored image. `GET /api/v1/public/branding/login-background` serves exactly that file without a session, with its ETag, and 404 without one. Uploads become WebP of at most 2560 px ([file-storage.md](file-storage.md)), which is large enough for a full-screen photo.
3. `GET /api/v1/public/manifest.webmanifest` is the web app manifest that lets a phone install the instance as an app. It carries the instance name as `name` and `short_name`, the default language as `lang`, the accent colour as `theme_color` (`#17705f`, the frontend's default accent, without one), the cream of the icon's tile (`#f4ebdd`) as `background_color`, which Android paints behind the icon on the launch screen, and the fixed icons in `frontend/public/icons/`. It is public, since browsers fetch it without credentials, and may be cached for five minutes. The frontend side is in [frontend-conventions.md section 3](frontend-conventions.md#3-styling-and-the-look).
4. `GET /api/v1/public/info` repeats the branding and display defaults, with `login_background_key` (a short hash of the background's id, or null) instead of the background's. The key changes with the image, so the sign-in screen puts it in the URL and never shows a cached copy of the previous photo.

## 5 webhooks

1. A subscription has a name, an http or https URL, the events it wants and a signing secret. The secret is shown only in the answer to create and rotate, stored encrypted, and signs every delivery the Standard Webhooks way (`webhook-id`, `webhook-timestamp`, `webhook-signature: v1,<base64 HMAC-SHA256 of "{id}.{timestamp}.{body}">`, plus `X-Tripmaker-Event`).
2. The event catalogue is `src/platform/domain/value_objects/webhook_event.py`. Platform registers `user.created`, `user.deleted` and `settings.changed`; the composition root registers the trips package's `trip.reminder` (`src/bootstrap/trips_hooks.py`), whose payload names the trip, the item, the kind of reminder and the day. A subscription may only name registered events; `GET /admin/webhooks/events` lists them.
3. A use case publishes through `WebhookPublisher` (`Platform.webhooks` in the dependency providers) inside its own transaction, so a delivery exists exactly when the change it reports was committed. The `notifications` settings section can switch every webhook off.
4. The webhook worker (`src/bootstrap/webhook_worker.py`) runs on every backend worker's event loop and sends due deliveries every 5 seconds. A delivery is claimed with a conditional update, so two workers never send it twice; one stuck in `sending` for 5 minutes goes back to `pending`.
5. A non-2xx answer or a failed request is retried after 1, 5, 30 and 120 minutes; after the fifth attempt the delivery is `failed`. A manual retry (`POST .../deliveries/{id}/retry`) sends again at once with the same `webhook-id`, so a receiver can drop duplicates, and does not count as an attempt. `POST .../test` sends a `ping` that is never retried.
6. The target guard, which also checks the addresses of the map services ([maps.md section 4](maps.md#4-map-services-and-their-ports)), refuses URLs with credentials, the stack's own service names, localhost, loopback, link-local (including the cloud metadata address), multicast and reserved addresses, checking every address a host resolves to. Private network addresses pass unless `allow_private_webhook_targets` is off. Redirects are not followed and the answer's body is never read; the log keeps the status, the duration and a short error category.
7. Privacy: `user.deleted` carries no data about the person. A delivery that describes a user (`user.created`) is linked to that user and deleted with them, so the log keeps no trace of a deleted account. `settings.changed` names the section and fields, never their values.
8. The delivery log keeps finished deliveries for 30 days.

## 6 banner

1. One banner, in the `banner` settings section: `enabled`, `severity` (`info`, `warning`, `critical`), a message per content locale of at most 500 characters, an optional `starts_at`/`ends_at` window and `dismissible`.
2. `GET /api/v1/public/banner?locale=` answers the active banner in the requested locale, else in the fallback language, else any, or `null`. Its `key` changes whenever the content changes, so a dismissal the frontend stores under the old key does not hide a new message.

## 7 in-app notices

1. A notice has a title and a body (the Markdown subset of [frontend-conventions.md section 3](frontend-conventions.md#3-styling-and-the-look)) per content locale, and is shown to every active person, not service accounts, once, until they acknowledge it. Switching a notice off hides it and keeps its acknowledgements; editing keeps them too, so a notice whose meaning changed should be a new one.
2. `GET /notices/pending` lists the signed-in user's unacknowledged active notices, oldest first, in their language (or `?locale=`); `POST /notices/{id}/acknowledge` is idempotent.
3. `GET /admin/notices/{id}/acknowledgements` lists who acknowledged when and who has not yet. Acknowledgements are deleted with their user.

## 8 mail

1. Mail is optional. With it off, a test mail answers 400 `MailNotConfiguredError`, and operational alerts, the welcome mail and the reminders of trips are not mailed; nothing else in the app mails.
2. The `mail` section: server, port, `security` (`starttls`, `tls` for SSL on port 465, `none`), user, encrypted password, `sender` and `sender_name` (the From header), `reply_to`, `verify_certificate` (off for a home relay with a self-signed certificate), `send_limit_per_hour` (counted per backend worker; 0 lifts it) and `alert_recipients`.
3. Mail kinds and their variables are declared once in `src/platform/domain/services/mail_templates.py`: `test_mail`, `operational_alert`, `trip_reminder` ([trips.md section 12](trips.md#12-reminders)) and `user_created`, the welcome mail an active account gets in its language right after an administrator creates it. The welcome mail names the sign-in address and a link to the login page but never the password, which the administrator hands over; it is sent after the commit and never fails the creation, a failure is logged. Each kind ships `<kind>.<locale>.html` files in `src/platform/adapters/outbound/external/mail/templates/`, whose `<title>` is the subject.
4. A send uses the administrator's template of the first language in the chain (recipient's language, instance default, fallback language) with a non-blank body, else the packaged file. Templates render with Jinja in a sandbox with autoescaping, so a value can never inject markup; a plain-text part is derived from the HTML.
5. The editor's endpoints under `/settings/mail/templates`: list (with defaults and `customized`), save per language (a blank body returns to the default; a template that does not render with the kind's sample values is refused), preview with the sample values, the packaged default, and HTML file import (`<title>` required) and export, which round-trip.
6. The alert catalogue (`src/platform/domain/value_objects/mail.py`, `GET /settings/mail/alerts`): `backup_failed` (Ark reports a problem of severity `error`, or does not answer; section 11), `webhook_disabled` (a webhook switched off after its last three deliveries failed for good), `maintenance_switched`, `storage_warning` (a storage warning that was not there at the last check). An alert never raises; a failure to mail it is logged.

## 9 maintenance mode

1. While the `maintenance` section is on, every write (anything but GET, HEAD and OPTIONS) and the whole MCP surface answer 503 with the code `MaintenanceModeError` and the message in the reader's language. Signing in and out, the public surface, the probes and `PUT /settings/maintenance` stay open, so an administrator can switch it off.
2. Each backend worker reads the state at most every 3 seconds; the worker that switches it sees the change at once.
3. `GET /api/v1/public/info` reports `maintenance {enabled, message, since}` for the banner.
4. From the server, for upgrades and restores: `docker compose exec maintenance /entrypoint.sh admin maintenance on --message "..."`, `off` and `status`.

## 10 retention and the nightly jobs

1. The `retention` section, in days, 0 keeping forever: security log 365, agent calls 90, webhook deliveries 30.
2. `src/bootstrap/nightly_jobs.py` runs on each worker's event loop, checks hourly and runs once a day: the retention purge, the sweep of uploads nothing uses ([file-storage.md section 1 point 9](file-storage.md#1-the-port)), then the check that mails `storage_warning` once per new warning, then the reminders of trips ([trips.md section 12](trips.md#12-reminders)). The purge also removes expired answers of the map services. The time of the last run and what was alerted are kept in the `job_state` settings row.
3. Another package adds purge steps with `deps.register_retention_purger(factory)`, a factory that takes the session and returns `async (RetentionSettings) -> int`.

## 11 backups through Ark

1. Ark is the backup sidecar ([OPERATIONS.md section 2.3](../OPERATIONS.md#23-backups)). The backend talks to it over its HTTP API at `ARK_URL` with `ARK_TOKEN` (`adapters/outbound/external/ark/ark_http.py`, the `IArkClient` port); without `ARK_URL` every backup feature is off and the switch and the move go ahead without a pause. The canonical description of the API is `docs/interface.md` in Ark's repository.
2. Routes (`backups_router.py`, `read:settings` for GET, `write:settings` for the rest): `GET /admin/backups` answers Ark's status, its settings, the stored source list, the ten newest runs and the kept backups, or only `enabled: false` without Ark; `PUT /admin/backups/config` (hour, keep days, keep at least, pre-migration revisions, restore test weekday, in Ark's ranges, recorded in the security log as `backup_settings_changed`); `POST /admin/backups/runs` with `manual`, `restore-test` or `verify` (202; pre-migration dumps belong to the entrypoint); `GET /admin/backups/runs/{run_id}` for the progress; `POST /admin/backups/sources/{source_id}/accept-shrink`; `POST /admin/backups/cloud/test`.
3. Ark's refusals keep their meaning: 409 `BackupRunInProgressError`, 409 `BackupPausedError`, 404 `BackupNotFoundError`; 409 `BackupsDisabledError` without Ark. Everything else is 503 `BackupServiceUnavailableError` with a fixed message; Ark's own words go to the log.
4. The source list names every place that holds files: `db` always, `local` (the `files` volume at `/sources/local` in Ark) and `s3` (the env's bucket and key pair) while the store takes uploads or still holds files. Each list carries a generation kept with a keyed fingerprint in the `backup_sources` settings row; a changed list gets the next one, and after a restore Ark answers `stale_generation` and the list goes out again above Ark's. Every process sends it on start (the entrypoint's `ark sources`), after a storage switch and hourly.
5. The hourly loop (`application/services/backup_loop.py`) runs in every process, and the first one each hour claims the turn through the `backup_alerts` row: it sends the source list, configures an Ark that has no configuration yet with its current settings, copies Ark's settings into the `backup_config` row, and checks Ark's problems. An error that appeared is mailed at once as `backup_failed` to the alert recipients, again once a day while any persists; Ark not answering counts as an error.
6. The storage switch and move pause Ark (`application/services/move_pause.py`, wired as the `IStorageSwitchGuard` and `IStorageMoveHook` of [file-storage.md section 5](file-storage.md#5-the-storage-switch)): before the switch commits the backend pauses Ark for an hour and sends the list with the target added, and refuses the switch with 503 `StorageSwitchHeldError` when that fails; the mover pauses again, waits up to 15 minutes for a running backup, renews the pause every minute and stops when the pause may lapse; at the end it sends the new list, accepts the shrink of the stores the move emptied and ends the pause.
7. The entrypoint (`src/bootstrap/cli/ark.py`) runs `prepare` before the migrations (open a database a restore left closed, ensure the `ark_backup` role with a SCRAM verifier, ask Ark for a pre-migration dump when migrations are pending) and `sources` after them.

## 12 log viewer

1. `GET /admin/logs?level=WARNING|ERROR|CRITICAL&limit=` (`read:security_log`) lists the newest warnings and errors of the backend worker that answers, from an in-memory ring buffer of 500 entries per worker; the full log stays on stdout.
2. Every message is redacted before it is kept: the configured secret and encryption keys, the initial password, the storage secret and the database password, any `password=`, `token=`, `secret=` or `api_key=` value, bearer tokens, credentials in URLs, and Tripmaker's own token and webhook secret formats.

## 13 feature switches

1. The `features` section is the one place for `agents`, `webhooks` and `public_links`. The first two are on for a fresh instance; `public_links` is off, so no trip can be opened without an account until an administrator allows it. The agents and notifications sections show the same flags as their `enabled` fields, and saving either side updates both. Switching `public_links` off closes every existing link at once, and switching it on again opens those that are still valid.
2. `GET /api/v1/public/info` reports them. The trips package checks `public_links` through `IFeatureSwitches` (section 17).

## 14 legal pages and the privacy statement

1. The imprint and the privacy statement are versioned per content locale in `legal_versions`; publishing (`POST /admin/legal/{kind}`) adds the next version, nothing is ever edited. `GET /api/v1/public/legal/{kind}?locale=` serves the current one without a session, always, so visitors of a public trip page can read them as well (the guest layout links them); `GET /admin/legal/{kind}/versions` lists the history.
2. `GET /admin/legal/privacy/draft?locale=` writes a draft from the instance's configuration (`privacy_draft.py`): what is stored, who sees a trip and whether new trips are open to everybody signed in ([trips.md section 9](trips.md#9-roles-and-members)), public links when they are on, the map providers the browser contacts, the map services in use and what they receive, the storage provider, Ark's backup hour and keep days with the day deleted data is gone from the backups, the retention, agents, webhooks, mail and the rules for deleting an account. Bracketed parts are the administrator's to fill in, and the draft is a starting point, not legal advice. A feature that sends data to somebody new must be named here.
3. Once a statement exists, a person who has not acknowledged its current version gets 403 `PrivacyAcknowledgementRequiredError` on every web, PAT and MCP request, except `GET /users/me`, `POST /users/me/privacy/acknowledge` and `/decline`, the auth routes and the public surface. Acknowledging names the version (409 `StalePrivacyVersionError` when it is not the current one); declining signs the user out. Whoever publishes a version has acknowledged it. Service accounts are never asked.
4. `GET /users/me` adds `privacy_acknowledgement_pending`, `privacy_version`, `privacy_acknowledged_version` and the time of the consent; `GET /api/v1/public/info` adds `imprint_published` and `privacy_statement_published`.
5. `GET /admin/legal/privacy/acknowledgements` (`read:settings`) shows which person acknowledged which version: `acknowledged` lists the active people on the current version, `pending` the others with the version they acknowledged last (null when never), each with the time. Service accounts are never listed; before the first statement both lists are empty.
6. Search engines find nothing here. The frontend's nginx answers `/robots.txt` itself with a fixed text that closes everything except the public trip pages and their API, which carry `noindex` ([trips.md section 10](trips.md#10-public-links)).

## 15 consents

1. `ai_agents` is the only consent, a timestamp on the user or null. `GET /users/me/consents`, `PUT /users/me/consents/{kind}` to give it, `DELETE` to withdraw it.
2. Without `ai_agents`, a personal access token with `use:mcp` cannot be created (403 `ConsentRequiredError`), no app can be approved through OAuth, and the MCP surface refuses the person's tokens. Withdrawing revokes every `use:mcp` token of the user and ends every connected app ([auth.md section 8](auth.md#8-oauth-for-hosted-ai-clients)).

## 16 maps

1. The `map_services` section (`GET` and `PUT /settings/map-services`) chooses the services for searching, routing and places nearby and holds their addresses, the openrouteservice key and the two limits. A provider that is chosen needs its address, and openrouteservice its key, or saving answers 422. The key is written only: `null` keeps it, an empty string clears it, and the answer says whether one is set.
2. The map types have routes of their own under `/maps/admin`, next to today's use of the services and a test of the current settings. The rules for all of it are in [maps.md](maps.md).

## 17 what Platform offers the trips package

1. `IFeatureSwitches` (`ports/outbound/feature_switches.py`): `get_features()`, implemented by the settings repository. The trips package passes that repository to its use cases.
2. `IInstanceFacts` (`ports/outbound/instance_facts.py`): `backup_retention(deleted_on=None)` gives Ark's keep days and the day data deleted then is gone from every backup (keep days plus one), and `backup_hour_utc()` the hour of the nightly backup, both read from the copy of Ark's settings in the `backup_config` row (Ark's defaults, 14 days and 03:00 UTC, before Ark was ever read); `deps.get_instance_facts`. `GET /settings/backup-retention` serves the same to every signed-in user, and the dialogs for deleting an account show it.
3. Retention purge steps, registered with `deps.register_retention_purger(factory)` (section 10).
4. Webhook events through `Platform.webhooks.publish` (section 5), and mails through `deps.mailer`.
5. The other registrations are listed in [architecture.md section 2](architecture.md#2-packages).
