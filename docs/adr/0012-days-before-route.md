# 0012 a trip is planned by its days, not by its route

- Status: accepted
- Date: 2026-12-28

## context

The planner first opened on the route: stops in their order with the legs between them, and drives listed among the things planned on a day. That suits a trip where driving is the point. Most trips consist of days spent somewhere, and many of those days have no travel at all.

## decision

The day is the centre of the planner. The days are its first view, each with the place it is spent at and what is planned on it, and a leg is shown as the connection between two days. The stored model stays as it is: stops with nights, legs between them and items with dates. Days are derived from it and never stored, also for a trip without dates, whose days are only numbered.

## consequences

Changing the nights of a stop or moving the trip still moves every later day without touching stored days. Nothing had to be migrated. An item can only be put on a day that has a date, so a trip without a start date keeps its items as ideas, and a trip is as long as its stops and dated items make it.
