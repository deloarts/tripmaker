# 0002 files live in one of three stores, switched in the admin area

- Status: accepted
- Date: 2026-12-27

## context

A trip carries cover pictures, photos and booking confirmations as PDF. Keeping them in Postgres means one dump holds the whole instance, which is the right default for a household. An instance with many photos, or one that already runs an object store, wants them out of the database. Choosing the store in the env file and moving files with a command line needs a shell, a restart and care about the files uploaded in between. The backup service also has to know which stores hold files, and has to pause while files move.

## decision

The metadata of every file stays in `stored_files`, and each row names the store that holds its bytes: `postgres` (the default), `local` (a Docker volume) or `s3` (any S3 service, the bundled SeaweedFS by default). The active store is a settings row, seeded once from `STORAGE__PROVIDER` and afterwards changed only in the admin area, which starts a background move in the same transaction. Every backend process runs a mover; a lease on the database clock lets one work at a time and lets another resume after a restart. A file changes store only after its copy was read back and matched its SHA-256. The connection settings stay in the environment and are shown read-only. The backend serves every file itself, whichever store holds it.

## consequences

An administrator moves files with one action and sees the progress and the failures. Files are readable during a move, since each row names where its bytes are. Every file passes through the backend, which costs some bandwidth but keeps one set of access rules and headers, and keeps the object store off the network browsers reach. The local and S3 stores write outside the database transaction, so a rolled-back upload can leave content no row names; it is never served. On an existing database the env value decides nothing, which the startup log says when the two differ.
