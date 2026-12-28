# installing

How to set up a new Tripmaker instance from the release images. It takes a Linux host with Docker, a domain name and either a reverse proxy with a TLS certificate or a Cloudflare Tunnel.

- [1 requirements](#1-requirements)
- [2 the env file](#2-the-env-file)
- [3 start the stack](#3-start-the-stack)
- [4 put it on the internet](#4-put-it-on-the-internet)
- [5 first sign-in](#5-first-sign-in)

## 1 requirements

- A Linux host with Docker Engine 24 or newer and the Compose plugin v2.20 or newer, on x86-64 or 64-bit ARM. The images are published for linux/amd64 and linux/arm64 under the same tags, so a Raspberry Pi 4 or 5 with a 64-bit OS pulls its own; a 32-bit OS is not supported. On a Raspberry Pi, a good SD card is enough for a household; a USB SSD is faster and survives power cuts better. Either way, copy the backups to another device ([OPERATIONS.md section 2.4](OPERATIONS.md#24-copying-backups-off-the-host)), since backups on the same card fail with it.
- A domain name for the instance, served over https. Browsers only allow passkeys on https (and on localhost), and the backend refuses to start in production with a plain-http `DOMAIN`.
- About 1 GB of RAM and enough disk for the database, which holds the photos and documents too.

## 2 the env file

Copy `docker-compose.yml` and `.env.example` to a directory on the host, for example `/srv/tripmaker`, then generate the env file:

```bash
python3 scripts/create_stack_env.py --domain https://trips.example.com --admin-mail you@example.com
```

The script fills in a database password, the signing key, the encryption key, the first administrator's password and the three keys of Ark, the backup sidecar (`ARK_TOKEN`, `ARK_SECRET_KEY`, `ARK_DB_PASSWORD`), and prints the administrator's password once. Without a checkout, copy `.env.example` to `.env` and fill in the same values by hand; `openssl rand -hex 32` makes a key. The backend refuses to start with any sample value left in (`backend/src/platform/infrastructure/config/boot_guard.py`).

Keep a copy of `SECURITY__ENCRYPTION_KEY` somewhere apart from the server: the database stores TOTP secrets, the mail password and the key of the map service encrypted with it, so a restored backup needs the same key.

The release images are published to GHCR as `ghcr.io/deloarts/tripmaker/backend` and `ghcr.io/deloarts/tripmaker/frontend`. `TRIPMAKER_VERSION` names the release to run. Pin a minor such as `v0.1` to receive patch releases with `docker compose pull`, or an exact tag such as `v0.1.0`.

## 3 start the stack

```bash
docker compose up -d
docker compose ps
```

The backend sets up Ark's database role and applies pending migrations before it starts its workers (on an existing database Ark takes a dump first), then seeds the system account from the `INIT__` values: the first start creates it, every later start syncs it back to them. The first start also creates the default groups and map types. The frontend listens on `127.0.0.1:8081` by default (`FRONTEND_BIND`, `FRONTEND_PORT`).

## 4 put it on the internet

**Behind a reverse proxy on the host** (Caddy, nginx, Traefik): forward the domain to `http://127.0.0.1:8081` and let the proxy terminate TLS and set `X-Forwarded-For` and `X-Forwarded-Proto`. The frontend trusts those headers from the external network's gateway (`TRIPMAKER_EXTERNAL_GATEWAY`, `192.168.253.1`), which a proxy on the same host connects through, and from the cloudflared tunnel (`TRIPMAKER_CLOUDFLARED_IP`, `192.168.253.251`). A proxy on another machine needs its address in `TRIPMAKER_TRUSTED_PROXIES` and `FRONTEND_BIND=0.0.0.0`. The backend in turn trusts forwarded headers only from the frontend's fixed address (`TRIPMAKER_FRONTEND_IP`, `192.168.253.250`), never from the other containers on that network. The compose networks use `192.168.252.0/24` (internal) and `192.168.253.0/24` (external). If these subnets clash with a network on the host, set `TRIPMAKER_INTERNAL_SUBNET` and `TRIPMAKER_EXTERNAL_SUBNET`, and with the latter the gateway, frontend and cloudflared addresses inside it.

**Through a Cloudflare Tunnel**: create a tunnel in the Cloudflare dashboard with the public hostname pointing at `http://frontend:80`, put its token into `TUNNEL_TOKEN` and start the profile:

```bash
docker compose --profile cloudflare up -d
```

No port on the host needs to be open then.

## 5 first sign-in

Open the domain and sign in as `system` with the printed password. The first sign-in asks you to set up two-factor authentication, which the system account cannot do without, and its sessions end 15 minutes after sign-in. The system account is meant for administration only, so create a personal account for planning trips. Then, in this order:

1. Keep the system account's password in the env file: every start sets it back to `INIT__PASSWORD`, so change it there.
2. In the admin area under **General**, name the instance and set the date, time and unit formats.
3. In the admin area, enter the mail server under **Notifications** and send a test mail, if the instance should send mail.
4. In the map settings of the admin area, choose the services for searching places, computing routes and finding places nearby. Searching works from the start through the public Photon server, which is meant for occasional use and receives what people type into the search; choose another service or switch it off there. Without a route service, legs are straight lines. openrouteservice needs a key of your own: confirm on its site what the plan of your key allows and costs, and set the daily limit to match. Photon and Valhalla can be hosted yourself ([reference/maps.md](reference/maps.md)).
5. Under **Groups**, look through the default groups the first start created (Planners, Agent users and Administrators), change or delete them to suit the instance, and under **Users** create the accounts. Put everybody who may create trips into Planners; people who only join trips of others need no group.
6. Decide in the General tab whether trips may be shared through public links, which is off at first, and whether new trips are visible to everybody who is signed in or only to their members, which is the default, and write the privacy statement from the draft in the Legal tab.

[OPERATIONS.md](OPERATIONS.md) continues with backups and updates.
