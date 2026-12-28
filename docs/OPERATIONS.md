# operating

How to keep a Tripmaker instance running: storage, backups, restores, updates, recovery and logs.

- [1 what holds the state](#1-what-holds-the-state)
- [2 storage and backups](#2-storage-and-backups)
  - [2.1 stores](#21-stores)
  - [2.2 moving files to another store](#22-moving-files-to-another-store)
  - [2.3 backups](#23-backups)
  - [2.4 copying backups off the host](#24-copying-backups-off-the-host)
- [3 restore](#3-restore)
  - [3.1 maintenance mode](#31-maintenance-mode)
- [4 updates](#4-updates)
- [5 recovery commands](#5-recovery-commands)
- [6 health and logs](#6-health-and-logs)
- [7 AI agents behind Cloudflare](#7-ai-agents-behind-cloudflare)

## 1 what holds the state

Postgres holds accounts, settings, trips, the security log and, while the `postgres` store holds them, every uploaded photo and document ([ADR 0002](adr/0002-file-stores-switched-in-the-admin-area.md)). Files in the `local` store live in the `files` volume, files in the `s3` store in the bucket. Redis holds only login throttling counters, short-lived replay claims and live update messages, which may be lost at any time. Ark, the backup sidecar, backs up the database and the files of every store that holds any (section 2.3), so its backups plus the env file with `SECURITY__ENCRYPTION_KEY` are a complete backup.

## 2 storage and backups

The admin area's **Storage and backup** tab shows the database and file sizes, the stores with the storage switch, and Ark's state, settings, runs and backups.

### 2.1 stores

The bytes of uploaded files go to one of three stores; the metadata always stays in Postgres. Which store takes new uploads is kept in the database and switched in the admin area (section 2.2). `STORAGE__PROVIDER` in the env file only picks the store a new database starts with. The exact rules are in [reference/file-storage.md section 4](reference/file-storage.md#4-stores).

| Store | Where | Pick it when |
| ----- | ----- | ------------ |
| `postgres` (default) | the database | a household instance; the database is the whole state |
| `local` | the `files` volume | the database should stay small |
| `s3` | an S3 service, the bundled SeaweedFS with `--profile seaweedfs` | many photos, or an object store on other hardware |

Ark backs up all three: the database with a dump, the `files` volume (mounted read-only into the `ark` service) and the bucket (read with the app's own key pair) file by file, each content once.

The connection settings come from the env file only and the tab shows them read-only: `STORAGE__LOCAL_DIR` for `local` (set by the compose file), and `STORAGE__ENDPOINT_URL`, `STORAGE__ACCESS_KEY` and `STORAGE__SECRET_KEY` (all three or none), `STORAGE__BUCKET_NAME` and `STORAGE__REGION` for `s3`. To change them, edit the env file (in Portainer the stack's env) and redeploy. For the bundled SeaweedFS, set `SEAWEEDFS_ACCESS_KEY` and a `SEAWEEDFS_SECRET_KEY` of at least 24 characters, the same pair as `STORAGE__ACCESS_KEY` and `STORAGE__SECRET_KEY`, and `STORAGE__ENDPOINT_URL=http://seaweedfs:8333`, then start with `docker compose --profile seaweedfs up -d`. SeaweedFS stays on the internal network; the backend serves every file itself.

The tab warns when the files share the database's machine (the `local` store or the bundled SeaweedFS), since losing that machine loses both; the off-site copy of section 2.4 covers it.

### 2.2 moving files to another store

In the Storage and backup tab, **Move files here** next to a store makes it the store of new uploads at once and moves every other file there in the background, with a progress bar. Every file stays visible while it moves: the backend serves each file from the store its row names, and a file changes store only once its copy was read back and matched its checksum. A file that cannot be moved stays where it is and is listed with the reason; **Move remaining files here** tries again. A restart of the backend resumes the move. **Check every file** reads every file from its store and compares its checksum, without changing anything. Moving needs `write:settings`.

Ark's backups pause for the whole move, since a backup that dumps the database and then copies the files would miss a file that moved in between. The switch adds the new store to Ark's source list and pauses the backups before it commits; when Ark cannot pause, the switch is refused and nothing moves. Every process that takes up the move pauses again and renews the pause while it runs; once every file was tried, the backend sends the new source list, confirms to Ark that the old store lost its files on purpose, and ends the pause. A pause that is not renewed ends on its own after an hour.

### 2.3 backups

Ark runs as the `ark` service next to the backend ([Ark's documentation](https://github.com/deloarts/ark) has the details). Every night it dumps the database and copies the files of every store into the `ark-backups-tripmaker` volume, and each week it restores the newest backup into a throwaway database to prove that it works. Before every migration the backend's entrypoint asks Ark for a dump of its own and waits for it; a failed dump stops the start before anything was migrated. These dumps are kept for the newest database revisions.

The backend sets up Ark's read-only database role `ark_backup` on every start, tells Ark where the files live (on start, after every storage change and hourly), sends a new Ark its first configuration, pauses the backups while files move (section 2.2), and mails the alert recipients of the mail settings when Ark reports an error, again each day while it persists, and when Ark does not answer.

The Storage and backup tab shows the state and problems, the last run and restore test, the next backup, the schedule and retention (editable, `write:settings`), encryption and the cloud tier, and the kept backups, with buttons to back up, run a restore test or verify the backups now. A change of the schedule or retention is recorded in the security log. The retention also decides what the privacy statement draft and the deletion dialogs say about how long backups keep deleted data. Encryption and the cloud tier are set in the env file only (`ARK_AGE_RECIPIENT`, `ARK_CLOUD_*`, see `.env.example`); the tab shows them read-only.

Ark needs `ARK_TOKEN`, `ARK_SECRET_KEY` and `ARK_DB_PASSWORD` in the env file. The compose file sets `ARK_URL` for the backend. Without `ARK_URL`, which only development leaves empty, the backend makes no backups and its entrypoint refuses to migrate a database that holds data; `TRIPMAKER_SKIP_PRE_MIGRATION_DUMP=true` migrates anyway while it is set, for an operator who took a backup by other means. Keep the env file, with `SECURITY__ENCRYPTION_KEY`, in a password manager: a restore needs the same key.

### 2.4 copying backups off the host

A backup on the same machine does not survive a failed disk, so copy the `ark-backups-tripmaker` volume to a second machine, ideally one in another building. The volume has a fixed name, so a sync container can mount it. Ark writes every file under a new name and never changes it, so the volume can be synced while it runs.

**Rules for any sync tool.**

1. Sync one way, from the server to the backup machine. The receiving side must not be able to change or delete anything on the server, or a mistake or ransomware there reaches the server too.
2. Ignore `*.partial`. Ark writes to a `.partial` name first and renames the file once it is complete.
3. A mirror is not a history. Keep older copies on the receiving side with the tool's file versioning or the receiving machine's own snapshots.
4. Check the copy where it lands: `ark verify --root <copy> --max-age 26h`, run on the backup machine on a schedule with a notification on failure, is the alarm that still works when the server is gone.

**Resilio Sync.** Share the volume with a read-only key, which satisfies rule 1, and add `*.partial` to the folder's `.sync/IgnoreList`. Resilio can run on the server as a container next to Tripmaker; put it in a `docker-compose.override.yml` beside `docker-compose.yml`, so `docker compose up -d` starts it with the rest and updates of Tripmaker's compose file never overwrite it. The official `resilio/sync` image ships only an x86-64 build; on a Raspberry Pi or another ARM machine use the LinuxServer.io image:

```yaml
services:
  resilio-sync:
    image: lscr.io/linuxserver/resilio-sync:<version tag>
    restart: unless-stopped
    environment:
      PUID: "1000"
      PGID: "1000"
      TZ: Etc/UTC
    ports:
      - "127.0.0.1:8888:8888"
      - "55555:55555/tcp"
      - "55555:55555/udp"
    volumes:
      - resilio_config:/config
      - ark-backups-tripmaker:/sync/tripmaker-backups:ro

volumes:
  resilio_config:
  ark-backups-tripmaker:
    external: true
```

Pick a version tag from the image's tag list rather than `latest`, so an update is a deliberate change. The web UI listens on the server's loopback address only; reach it through an SSH tunnel (`ssh -L 8888:localhost:8888 tripmaker-host`). Port 55555 carries the sync traffic and has to be reachable from the backup machine; Resilio falls back to its relay servers when it is not.

**Syncthing.** Share the volume as a "Send Only" folder and accept it as "Receive Only" on the backup machine. Put `*.partial` in the folder's `.stignore` and turn on staggered file versioning on the receiving side.

**The cloud tier.** Ark itself can copy every backup to an S3 bucket with versioning and object lock (`ARK_CLOUD_*`, which requires `ARK_AGE_RECIPIENT`, so the backups are encrypted before they leave the machine). The tab's **Test** button checks the connection.

## 3 restore

There is no restore button. A restore runs Ark's one-shot `ark-restore` service, started by stack variables, so it works from Portainer's stack editor as well as from a shell. Switch on maintenance mode first (section 3.1) when the instance is still running.

1. In the Storage and backup tab, pick the backup and open **How to restore**. The dialog shows the variables below with its id and the current UTC time filled in.
2. Set `ARK_RESTORE_BACKUP=<id>`, `ARK_RESTORE_CONFIRM=<id>` (the same id again) and `ARK_RESTORE_REQUEST=<UTC time, such as 2026-12-12T09:30Z>`, valid for an hour, plus `RESTORE_AGE_IDENTITY` for an encrypted backup. Add `ark-restore` to `COMPOSE_PROFILES` and update the stack, or run `docker compose --profile ark-restore up -d` after editing the env file.
3. Follow the log of `tripmaker-ark-restore-1`. It ends with "Restore of backup <id> finished." and exit code 0, or says why it stopped. Ark backs up the current state first, then swaps the restored database in and writes the files back; the database it replaced stays as `tripmaker_before_restore_<time>`.
4. Restart the backend. Its entrypoint opens the restored database, which Ark keeps closed until then, and migrates it when the image is newer.
5. Remove the restore variables and the profile and update the stack again.

The files of the `local` store go back into the `files` volume; the files of an `s3` store are written back to `STORAGE__ENDPOINT_URL` and `STORAGE__BUCKET_NAME` with `STORAGE__ACCESS_KEY` and `STORAGE__SECRET_KEY`. After a lost server, set up a new one from [INSTALLATION.md](INSTALLATION.md) with the same env file, copy the backup folder back from the backup machine into the `ark-backups-tripmaker` volume, then restore as above.

The env file must carry the same `SECURITY__ENCRYPTION_KEY` as when the backup was taken. With a different key the instance still starts, but TOTP secrets, the mail password and the key of the map service load as unset: affected users set up two-factor authentication again, and the password and the key have to be entered again.

### 3.1 maintenance mode

Switch the app to read-only before a restore or a risky update, so nobody writes in between: in the admin area under **Operations**, or from the server with

```bash
docker compose --profile maintenance up -d maintenance
docker compose exec maintenance /entrypoint.sh admin maintenance on --message "Back at 9."
docker compose exec maintenance /entrypoint.sh admin maintenance off
```

Every page shows the banner, writes answer 503, and signing in stays possible.

## 4 updates

With `TRIPMAKER_VERSION` pinned to a minor, an update is:

```bash
docker compose pull
docker compose up -d
```

The backend migrates the database before it starts. Read the release notes first; take a backup on demand in the Storage and backup tab before a minor update. Moving to a new minor means changing `TRIPMAKER_VERSION` in the env file.

## 5 recovery commands

The backend image carries an admin CLI for the cases the UI cannot fix, such as a forgotten administrator password or a lost authenticator:

```bash
docker compose exec backend /entrypoint.sh admin reset-password <email>
docker compose exec backend /entrypoint.sh admin reset-totp system
```

Both take the account's e-mail address, or `system` for the system account, and sign the account out everywhere. The new password is read from the terminal, never from the command line. The system account's password comes from `INIT__PASSWORD`: every start syncs the account back to the `INIT__` values, so a forgotten system password is fixed by setting `INIT__PASSWORD` and restarting the backend, and `admin reset-password system` lasts only until the next start. The system account's two-factor authentication is mandatory and cannot be reset in the app, so `admin reset-totp system` is the only way back after a lost authenticator; the next sign-in shows a new QR code. When the backend itself does not start, run the same commands in the maintenance sidecar, which never migrates or starts the app:

```bash
docker compose --profile maintenance up -d maintenance
docker compose exec maintenance /entrypoint.sh admin reset-totp system
docker compose --profile maintenance stop maintenance
```

## 6 health and logs

`/health` answers as long as the backend process runs; `/ready` also checks the database and Redis and answers 503 when either is down. Both are reachable through the frontend's nginx. Every container logs to stdout with a size cap (`docker compose logs -f backend`); `LOG_FORMAT=json` writes one JSON object per line for a log aggregator. Sign-ins and account changes are in the security log in the admin area under **Auth**.

When searching places or computing routes stops working, look at today's use and run the test in the map settings of the admin area. A spent limit only means waiting: the instance's own limit starts again at midnight UTC, the quota of a provider by the provider's rules. Trips can be planned and saved meanwhile, and legs that stayed straight lines are routed on request later ([reference/maps.md section 6](reference/maps.md#6-errors)).

## 7 AI agents behind Cloudflare

Hosted AI apps (ChatGPT, claude.ai) call Tripmaker from their own servers, without a browser, when they discover, register, fetch tokens and call tools. Behind Cloudflare these paths must therefore pass without a challenge:

- `/.well-known/oauth-*`, the discovery documents;
- `/api/v1/oauth/*`, registration, tokens and revocation;
- `/api/v1/mcp`, the tool calls.

Keep them out of any Cloudflare Access application, and add a WAF custom rule that skips Bot Fight Mode, managed challenges and rate limiting rules for them (for example `starts_with(http.request.uri.path, "/.well-known/oauth-") or starts_with(http.request.uri.path, "/api/v1/oauth/") or http.request.uri.path eq "/api/v1/mcp"`). Tripmaker authenticates and rate limits these requests itself. The consent page `/oauth/authorize` is opened by a person's browser and may stay behind the usual protection.

`DOMAIN` must be the public https origin, since the discovery documents and the token audience are built from it. The frontend's nginx routes the discovery documents to the backend and accepts MCP request bodies up to 41 MB, the limit of the transport. Agent calls and OAuth events land in the agent call log and the security log with the client address nginx resolved, so `TRIPMAKER_TRUSTED_PROXIES` has to cover the tunnel's address when cloudflared runs outside the stack.
