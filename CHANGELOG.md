# changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

The project starts from Cuisine 0.5.1 as its baseline. Changes made before that are listed in Cuisine's changelog.

## [Unreleased]

### Fixed

- Setting up a passkey offers a fixed list of key algorithms again, instead of the changed default of the WebAuthn library.
- A script or style that is missing for a moment during a deploy is no longer remembered as missing for a year by browsers and CDNs.

## [0.1.0] - 2026-12-29

### Added

- Trips planned day by day, with or without dates: every day shows where it is spent and what is planned on it. Dates follow from the nights at each place.
- Visits for a certain day or for any day at a base, added from the days, the bases or the map.
- Locations of bookings and visits that can be hidden on the map, such as the airport at home.
- Lines on the map from each base to its visits, in a colour of their own.
- Any number of visits on each day with the ways between them. Everything on a day, also flights, rental cars and check-ins, is dragged into the order one likes, and starts in a sensible one. A picked place is put on a day with one click, and choosing a day shows its round on the map, by road on request.
- Flights, trains, rental cars and hotels booked in a few fields from the Bookings tab, or straight from a place found on the map. The way from an airport to the first place is added by itself, and booked nights that do not fit the plan are pointed out with a button that settles it.
- An optional last day for a trip. Nights without a base are pointed out until then, and new bookings start with fitting dates.
- A hotel booked where no base is planned adds the base as well, named like the hotel, and a base can be moved to its hotel.
- A place picked on the map kept as an idea with one click, to be given a day later.
- Travel between the days that have any, by car, ferry, train, plane, bike or on foot.
- A plan at every place and for the whole trip: places to sleep, rentals, activities, areas, food, transport and notes, with times, bookings, costs and documents.
- An interactive map with several map types, which administrators extend in the admin area without a new release.
- Place search, computed routes and places nearby through openrouteservice, Photon or Valhalla. Searching works without any setup; everything else works without these services.
- Trips that everybody who is signed in can look at, without the details of the bookings. The owner switches it per trip, and administrators set what new trips start with and whether owners may choose.
- Shared trips with owners, editors and viewers, live updates, and public view-only links.
- An overview of all bookings, hints about gaps in a plan, reminders by mail and webhook, packing and to-do lists one can reorder, photos and a print view.
- A trip exported as a `.tri` file with its plan, bookings, lists, photos and documents, and imported again as a new trip, here or on another instance.
- Documents and pictures that open in a dialog inside the app.
- Import from GPX, export to GPX and calendar files, and trips kept on a device for reading without a connection.
- Trips kept on a device are deleted from it once the device was signed out from elsewhere, for example after losing a phone. A session that merely runs out keeps them.
- What an AI agent drafted is accepted or deleted on its card, or all at once at the top of the trip.
- MCP tools with which an AI agent reads trips and drafts new ones for a person to confirm.
- A loading screen that writes the instance's name, and a sign-in page over the contour lines of a landscape that is new on every visit.
