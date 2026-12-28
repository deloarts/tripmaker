# 0010 plans keep local wall times plus a time zone

- Status: accepted
- Date: 2026-12-27

## context

A check-in at 15:00 is at 15:00 where the hotel is. A trip crosses time zones, a flight may land earlier on the clock than it left, and the rules for daylight saving may change between planning and travelling. Stored as UTC, a planned time would shift on screen with the reader's zone and would become wrong when an offset changes. Everything else the app stores, such as sessions and logs, is a moment in time and belongs in UTC.

## decision

Dates and times of a plan are stored as they stand on the clock at the place: a date and an optional time without an offset. The time zone is the one of the place, an IANA name the server computes from the coordinates with an offline library, and a client's own value is ignored. The dates of the stops are derived from the start date, the nights and the days of the legs instead of being stored. Timestamps of the app itself stay `UtcDateTime`.

## consequences

A time reads the same for everybody and needs no conversion, and moving a trip shifts dates without touching times. A duration across two zones needs both zones, and comparisons within a trip use the plain local times. Calendar exports name the zone of each event. Code must never pass a planned time through a UTC conversion.
