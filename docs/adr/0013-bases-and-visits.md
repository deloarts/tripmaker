# 0013 bases are slept at, visits are gone to

- Status: accepted
- Date: 2026-12-28

## context

A place of a trip meant two things: where a night is spent and where somebody goes. Only one place fitted on a day, so a day trip to three towns needed stops without nights and the base a second time in the route.

## decision

A stop is a base, a place to sleep at. What a day leads to is a visit: a dated item of the plan with a location. The ways between the base and the visits are derived when the day is shown. Real roads are computed for one day at a time, on request, because the free quota of a routing service would not last for all days.

## consequences

Nothing had to be migrated, since visits are items that existed before. The nights and dates of a trip never depend on what is visited. A stop without a night still exists, for a trip that starts at home or was planned before, and is shown as passed. The computed road of a day is lost when the page is left, but the cache answers it again without a new request.
