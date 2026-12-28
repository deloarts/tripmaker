# architecture decision records

An ADR records one decision that shapes the code: the situation that forced it, what was decided, and what follows from it. ADRs explain why the code looks the way it does; the rules themselves live in [CONTRIBUTING.md](../CONTRIBUTING.md), [DEVELOPMENT.md](../DEVELOPMENT.md) and [reference/](../reference/README.md).

## index

| ADR | Title | Status |
| --- | ----- | ------ |
| [0001](0001-hexagonal-without-bounded-contexts.md) | Hexagonal layers without bounded contexts | accepted |
| [0002](0002-file-stores-switched-in-the-admin-area.md) | Files live in one of three stores, switched in the admin area | accepted |
| [0003](0003-trunk-based-release-flow.md) | Trunk-based flow with release PRs that tag on merge | accepted |
| [0004](0004-secret-encryption-at-rest.md) | Encrypt readable secrets at rest with a dedicated key | accepted |
| [0005](0005-openvue-ui-library.md) | OpenVue as the UI component library | accepted |
| [0006](0006-backups-through-ark.md) | Backups run in Ark, the shared backup sidecar | accepted |
| [0007](0007-trip-as-one-aggregate.md) | A trip is one aggregate with a version check | accepted |
| [0008](0008-relaxed-map-csp.md) | The content security policy allows map content from any https host | accepted |
| [0009](0009-map-services-behind-ports.md) | Map services sit behind ports with swappable providers | accepted |
| [0010](0010-local-wall-times-plus-zone.md) | Plans keep local wall times plus a time zone | accepted |
| [0011](0011-json-geometry-instead-of-postgis.md) | Geometry is stored as JSON instead of in PostGIS | accepted |
| [0012](0012-days-before-route.md) | A trip is planned by its days, not by its route | accepted |
| [0013](0013-bases-and-visits.md) | Bases are slept at, visits are gone to | accepted |

## writing a new ADR

Write one when a change sets a rule others must follow, picks between real alternatives, or would surprise a reader of the code without its reason. Copy the template below into `NNNN-short-title.md` with the next free number, keep each section to one short paragraph, and add a row to the index. An accepted ADR is not rewritten; a later decision that replaces it gets its own ADR, and the old one's status becomes `superseded by NNNN`.

```markdown
# NNNN title as a short statement of the decision

- Status: proposed | accepted | superseded by NNNN
- Date: YYYY-MM-DD

## context

## decision

## consequences
```
