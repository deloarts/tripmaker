# 0001 hexagonal layers without bounded contexts

- Status: accepted
- Date: 2026-12-27

## context

Tripmaker is built from the code of Cuisine, a self-hosted cookbook of the same author, which in turn follows Glados, a modular monolith of several bounded contexts with import contracts between them, a read side, a transactional outbox and event workers. That structure pays for itself in a large domain worked on by several people over years. Tripmaker has one small domain, the trip, next to the platform concerns (accounts, sign-in, settings, files). Copying the full modularity would mean more packages, contracts and wiring than code.

## decision

The backend keeps the hexagonal layers inside each package (domain, ports, application, adapters), the dependency rule (inward only), async I/O and the shapes of use cases and repositories. It has no bounded contexts: `platform` holds users, auth, settings and files, `trips` holds trips and maps, `shared_kernel` holds what both need, and `bootstrap` is the composition root. `trips` may use Platform, and Platform never imports `trips`. There are no import contracts, no read side and no general event bus. The one place that needs reliable delivery, webhooks, writes its deliveries in the same transaction as the change and sends them from a small background worker.

## consequences

New code has an obvious home and few files, and the platform package can be compared with its origin file by file. The layer rule is kept by review instead of a tool, so a stray import is caught later. Live updates of a trip go through Redis pub/sub to server-sent events rather than through an outbox, and the MCP surface is one more inbound adapter next to the web API. Should the trips package ever grow into several independent areas, splitting it is a later decision with its own ADR.
