# Tripmaker

Tripmaker is a self-hosted trip planner for a household and its friends. It runs as a small Docker stack behind your own domain. There is no open sign-up; an administrator creates every account.

You plan a trip day by day: where you are, where you sleep, what you want to see, with times, bookings and costs. Travel is the connection between days, and many days have none. The days, the map and the bookings are three views of the same data.

> Tripmaker is in early development and has no release yet. [CHANGELOG.md](CHANGELOG.md) lists what is in place.

## what it does

- **Trips.** A title, a cover, a start date or none yet, and a status from idea to done. The dates follow from the start and the nights at each place.
- **Days.** Every day shows where it is spent and what is planned on it, with or without dates. Travel appears between the days that have any.
- **Bases and visits.** A base is where you sleep for some nights: search for it or click the map, say how many nights you stay, and drag the bases into order. A visit is what you want to see, on a certain day or any time while you are at a base. A fixed arrival date that no longer fits is shown as a conflict and never changed silently.
- **Travel.** The way between two bases by car, bike or on foot follows real roads, with distance and duration. Ferries, trains and flights are entered by hand.
- **Plans and bookings.** Hotels, hostels, campsites, car rental, sights, food and transport, each with times, confirmation number, cancellation deadline and documents. Hints point out a night without a bed or a rental that ends too early.
- **Costs.** Prices per booking, summed per currency.
- **On the road.** A trip kept on the device can be read without a connection, and prints as an itinerary.
- **Map types.** Vector and raster maps in one switcher. An administrator adds another map type in the browser, without an update of the app.
- **Sharing.** A trip is private to its members, who are owners, editors or viewers. Changes appear live on every open device. A public link shows a trip read-only to people without an account, and a trip can be exported as a file and imported again.
- **Accounts and security.** Groups with freely chosen permissions, passwords with two-factor authentication, passkeys, personal access tokens, API keys and a security log.
- **Administration.** Branding, mail, webhooks, banners and notices, legal pages and consents, a log viewer, maintenance mode and backups. Photos are stored as WebP without location data, in the database by default, so one database dump is the whole instance; the admin area moves them to a files volume or an S3 store in the background.

## quick start

For a local development environment with Docker, Python 3.13, Poetry and Node 22:

```bash
make setup         # dependencies, git hooks and .env.dev
make infra         # Postgres and Redis in Docker
make dev-backend   # http://localhost:3001
make dev-frontend  # http://localhost:5175, in a second terminal
```

Sign in as `system` with the `INIT__PASSWORD` from `.env.dev`. `make seed-dev` adds two sample accounts.

## installation

[docs/INSTALLATION.md](docs/INSTALLATION.md) sets up a new instance from the release images. [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) covers the local development environment in detail, and [docs/OPERATIONS.md](docs/OPERATIONS.md) covers backups, updates and recovery.

## maps and provider keys

The maps need no key: [OpenFreeMap](https://openfreemap.org/) is the default, and the standard [OpenStreetMap](https://www.openstreetmap.org/) map is the alternative. Browsers load the maps directly from the provider, which therefore sees the viewer's IP address and the area viewed.

Searching for places works without a key as well, through the public [Photon](https://photon.komoot.io/) server. Routes and places nearby use [openrouteservice](https://openrouteservice.org/) with one key for the whole instance, or a Valhalla server of your own; an administrator sets them up in the admin area. Only the backend talks to these services, so the key stays secret and they never see who asked. With a free key a used-up quota ends in a "try again later". What a key costs is up to its plan, so check that yours is a free one. Without these services everything else still works; you drop pins, type addresses and enter driving times by hand.

## documentation

| Guide | For |
| ----- | --- |
| [docs/CONTRIBUTING.md](docs/CONTRIBUTING.md) | Architecture, conventions and how to add things |
| [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) | Local setup, tests, migrations |
| [docs/INSTALLATION.md](docs/INSTALLATION.md) | Deploying a new instance |
| [docs/OPERATIONS.md](docs/OPERATIONS.md) | Backups, updates, recovery |
| [docs/MCP_INTEGRATION.md](docs/MCP_INTEGRATION.md) | Connecting AI agents |
| [docs/RELEASING.md](docs/RELEASING.md) | Versioning and the release flow |
| [docs/reference/](docs/reference/README.md) | The detailed rules behind each guide |
| [docs/adr/](docs/adr/README.md) | Why the code is shaped this way |

## attribution

Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), available under the Open Database License. The default maps come from OpenFreeMap and use the [OpenMapTiles](https://openmaptiles.org/) schema. Every map in the app shows the attribution of its provider, which must stay visible. Tripmaker is built on the platform of Cuisine, a self-hosted cookbook by the same author.

## license

Tripmaker is source-available under the [DELOARTS License (DAL) 1.0.0](LICENSE.md). You may use, change and share it for noncommercial purposes. Any commercial use needs a separate commercial license from license@deloarts.com. Map data and the services Tripmaker talks to have their own terms.

The components Tripmaker is built from keep their own licenses. An instance serves the license texts of everything in its web app at `/third-party-licenses.txt`, and the backend image carries them with every Python package below `/app/.venv`.
