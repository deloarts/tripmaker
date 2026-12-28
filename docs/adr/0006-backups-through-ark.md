# 0006 backups run in Ark, the shared backup sidecar

- Status: accepted
- Date: 2026-12-27

## context

A backup has to cover the database and the files of every store, keep versions, prove that a restore works, and stay out of the way while files move between stores. A nightly `pg_dump` in a sidecar of Tripmaker's own would do little of that. The DELOARTS web apps share one backup service, Ark, which backs up a database and file sources, keeps versions with a retention, tests restores, encrypts, copies to a cloud bucket and restores in a one-shot container.

## decision

Tripmaker runs Ark next to it as described in Ark's interface. The backend tells Ark its sources (the database and every store that holds files), sends the schedule and retention kept in the admin area, pauses Ark around a storage switch and move, and reads Ark's state for the Storage and backup tab. A copy of the configuration stays in the settings table, so the privacy draft and the deletion texts read the retention without asking Ark, and a new Ark receives it. The entrypoint asks Ark for a dump before it migrates a database that holds data. Ark's problems become backup alerts, mailed when they appear and reminded daily.

## consequences

Files are backed up with the database, and a restore needs no guide beyond starting `ark-restore`. Tripmaker depends on Ark being reachable: the tab shows when it is not, a storage switch is refused while Ark cannot pause, and a migration is refused without a dump unless an operator skips it explicitly. The env file needs Ark's token, secret key and database password.
