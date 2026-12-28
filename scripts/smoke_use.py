#!/usr/bin/env python3
"""Uses a freshly started stack once, through its frontend: signs in with two
factors, plans a small trip, stores a photo and reads it back, sends saves in
the same moment, exports and imports the trip and has Ark take a backup. It
needs an empty instance and only the standard library. No map service is
called, since search is switched off first. Used by smoke_release_images.sh.

Usage: SMOKE_PASSWORD=... scripts/smoke_use.py http://127.0.0.1:18080
"""

import base64
import hashlib
import hmac
import json
import os
import struct
import sys
import time
import urllib.error
import urllib.request
import zlib
from concurrent.futures import ThreadPoolExecutor
from typing import Any

BASE = sys.argv[1].rstrip("/")
WEB = "/api/v1/web"
cookies: dict[str, str] = {}


def request(
    method: str, path: str, body: Any = None, expect: int = 200, **headers: str
) -> tuple[bytes, dict[str, str]]:
    status, content, answer = send(method, path, body, **headers)
    if status != expect:
        sys.exit(f"{method} {path} answered {status}, not {expect}: {content[:500]!r}")
    return content, answer


def send(
    method: str, path: str, body: Any = None, **headers: str
) -> tuple[int, bytes, dict[str, str]]:
    data = body if isinstance(body, bytes) or body is None else json.dumps(body).encode()
    sent = {"X-Requested-With": "tripmaker", "Content-Type": "application/json"}
    # The session cookie is Secure, which a cookie jar refuses to send over http.
    if cookies:
        sent["Cookie"] = "; ".join(f"{k}={v}" for k, v in cookies.items())
    sent.update({k.replace("_", "-"): v for k, v in headers.items()})
    call = urllib.request.Request(BASE + path, data=data, headers=sent, method=method)
    try:
        with urllib.request.urlopen(call, timeout=60) as answer:
            for line in answer.headers.get_all("Set-Cookie") or []:
                name, _, value = line.split(";")[0].partition("=")
                cookies[name] = value
            return answer.status, answer.read(), dict(answer.headers)
    except urllib.error.HTTPError as error:
        return error.code, error.read(), dict(error.headers)


def ask(method: str, path: str, body: Any = None, expect: int = 200, **headers: str) -> Any:
    content, _ = request(method, path, body, expect, **headers)
    return json.loads(content) if content else None


def upload(path: str, name: str, kind: str, content: bytes) -> Any:
    head = (
        f'--smoke\r\nContent-Disposition: form-data; name="file"; filename="{name}"\r\n'
        f"Content-Type: {kind}\r\n\r\n"
    )
    body = head.encode() + content + b"\r\n--smoke--\r\n"
    return ask("POST", path, body, 201, Content_Type="multipart/form-data; boundary=smoke")


def totp(secret: str) -> str:
    key = base64.b32decode(secret + "=" * (-len(secret) % 8))
    digest = hmac.new(key, struct.pack(">Q", int(time.time()) // 30), hashlib.sha1).digest()
    offset = digest[-1] & 15
    return f"{(int.from_bytes(digest[offset : offset + 4]) & 0x7FFFFFFF) % 1_000_000:06}"


def png() -> bytes:
    def chunk(name: bytes, data: bytes) -> bytes:
        return (
            struct.pack(">I", len(data)) + name + data + struct.pack(">I", zlib.crc32(name + data))
        )

    size = 32
    rows = (b"\0" + b"\x5a\xa0\x3c" * size) * size
    header = struct.pack(">IIBBBBB", size, size, 8, 2, 0, 0, 0)
    return (
        b"\x89PNG\r\n\x1a\n"
        + chunk(b"IHDR", header)
        + chunk(b"IDAT", zlib.compress(rows))
        + chunk(b"IEND", b"")
    )


def sign_in(password: str) -> None:
    login = ask("POST", "/api/v1/auth/login", {"login": "system", "password": password})
    bearer = {"Authorization": f"Bearer {login['setup_token']}"}
    secret = ask("POST", f"{WEB}/users/me/totp/enroll", **bearer)["secret"]
    ask("POST", f"{WEB}/users/me/totp/confirm", {"code": totp(secret)}, **bearer)
    ask("GET", f"{WEB}/users/me")


def plan() -> dict[str, Any]:
    services = ask("GET", f"{WEB}/settings/map-services")
    services = {k: v for k, v in services.items() if k != "ors_api_key_set"}
    off = dict.fromkeys(("geocoder", "router", "place_finder"), "none")
    ask("PUT", f"{WEB}/settings/map-services", services | off)
    body = {"title": "Smoke & Söhne", "currency": "EUR", "start_date": "2027-03-27"}
    trip = ask("POST", f"{WEB}/trips", body, 201)
    path = f"{WEB}/trips/{trip['id']}"

    def change(method: str, where: str, value: Any = None) -> Any:
        nonlocal trip
        answer = ask(method, f"{path}{where}?version={trip['version']}", value)
        trip = answer.get("trip", answer)
        return trip

    oslo = {"name": "Oslo", "lat": 59.9133, "lon": 10.739}
    change("POST", "/stops", {"place": oslo, "nights": 2})
    if trip["stops"][0]["departs_on"] != "2027-03-29":
        sys.exit(f"The nights do not lead over the change of the clocks: {trip['stops']}")
    file = upload(f"{WEB}/files", "photo.png", "image/png", png())
    change("POST", "/photos", {"file_id": file["id"], "day": "2027-03-28", "caption": "Fjord"})
    content, _ = request("GET", f"{WEB}/files/{file['id']}/content")
    if not content.startswith(b"RIFF"):
        sys.exit("The stored photo does not come back as WebP.")

    # Of two saves based on the same version exactly one may win.
    def rename(title: str) -> int:
        where = f"{path}?version={trip['version']}"
        return send("PUT", where, body | {"title": title})[0]

    with ThreadPoolExecutor(8) as pool:
        answers = sorted(pool.map(rename, [f"Smoke {n}" for n in range(8)]))
    if answers != [200] + [409] * 7:
        sys.exit(f"Saves in the same moment answered {answers}.")
    trip = ask("GET", path)
    exported, _ = request("GET", f"{path}/export.json")
    copy = upload(f"{WEB}/trips/import", "trip.json", "application/json", exported)
    if copy["stops"][0]["place"]["name"] != "Oslo":
        sys.exit("An exported trip does not come back.")
    return dict(trip)


def back_up() -> None:
    run = ask("POST", f"{WEB}/admin/backups/runs", {"trigger": "manual"}, 202)
    for _ in range(60):
        time.sleep(2)
        run = ask("GET", f"{WEB}/admin/backups/runs/{run['id']}")
        if run["finished"]:
            break
    if not run["finished"] or run["error_code"] or run["issues"]:
        sys.exit(f"Ark's backup did not go through: {run}")
    if not ask("GET", f"{WEB}/admin/backups")["backups"]:
        sys.exit("Ark lists no backup after its run.")


sign_in(os.environ["SMOKE_PASSWORD"])
print("Signed in with two factors.", flush=True)
print(f"Planned, exported and imported a trip: {plan()['title']}.", flush=True)
back_up()
print("Ark took a backup.", flush=True)
