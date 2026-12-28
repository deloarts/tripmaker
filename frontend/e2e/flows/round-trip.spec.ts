/** Trips that leave the app as a file and come back. */
import { readFileSync } from 'node:fs'

import { BERGEN, expect, openTrip, OSLO, test, type TripAnswer } from '../support/app'

interface TripFile {
  exported_at?: string
  stops: { place: { name: string } }[]
}

test('exports and imports a trip as a file', async ({ person, isMobile }) => {
  test.skip(isMobile, 'The same on every screen.')
  const { page, api } = await person('Anna')
  let trip: TripAnswer = await api.createTrip({ title: 'Fjörds & "more" <3', start_date: '2027-03-27', visibility: 'instance' })
  trip = await api.change(trip, 'POST', '/stops', { place: { ...OSLO, name: 'Øvre <Oslo> & "Süd"' }, nights: 2 })
  trip = await api.change(trip, 'POST', '/stops', { place: BERGEN, nights: 1 })
  trip = await api.change(trip, 'POST', '/items', { kind: 'activity', title: 'Night walk', start_date: '2027-03-28', start_time: '02:30', place: OSLO })
  trip = await api.change(trip, 'PUT', '/days/2027-03-28/order', { entries: [{ item_id: trip.items[0]!.id, end: false }] })
  trip = await api.change(trip, 'POST', '/lists', { title: 'Packing', kind: 'packing', entries: [{ text: 'Tent', done: true }] })

  await openTrip(page, trip.id)
  const download = async (name: string) => {
    await page.getByRole('button', { name: 'More actions' }).click()
    const file = page.waitForEvent('download')
    await page.getByRole('menuitem', { name }).click()
    const path = await (await file).path()
    return { content: readFileSync(path), text: readFileSync(path, 'utf8') }
  }
  const exported = await download('Export trip')
  const gpx = await download('Export for navigation (GPX)')
  const ics = await download('Export to calendar (ICS)')
  // The hour the clocks skip stays what was typed.
  expect(ics.text).toContain('20270328T023000')
  expect(gpx.text).toContain('Øvre &lt;Oslo&gt;')

  await page.goto('/trips')
  const choose = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'Import trip' }).click()
  await (await choose).setFiles({ name: 'trip.tri', mimeType: 'application/octet-stream', buffer: exported.content })
  await page.waitForURL(/\/trips\/[0-9a-f-]{36}/)
  const copy = await api.trip(new URL(page.url()).pathname.split('/').pop()!)
  expect(copy.id).not.toBe(trip.id)
  expect([copy.title, copy.visibility, copy.items[0]?.start_time, copy.items[0]?.day_position]).toEqual([trip.title, 'private', '02:30:00', 0])
  const content = async (id: string) => {
    const { exported_at: _, ...rest } = await api.send<TripFile>('GET', `/trips/${id}/export.json`)
    return rest
  }
  expect(await content(copy.id)).toEqual(await content(trip.id))

  // The GPX file into an empty trip.
  const empty = await api.createTrip({ title: 'From GPX' })
  await openTrip(page, empty.id)
  await page.getByRole('button', { name: 'More actions' }).click()
  const pick = page.waitForEvent('filechooser')
  await page.getByRole('menuitem', { name: 'Import places (GPX)' }).click()
  await (await pick).setFiles({ name: 'trip.gpx', mimeType: 'application/gpx+xml', buffer: Buffer.from(gpx.text) })
  await expect.poll(async () => (await api.trip(empty.id)).stops.map((s) => s.place.name)).toContain('Øvre <Oslo> & "Süd"')

  // A broken file says so and makes no trip.
  await page.goto('/trips')
  const count = (await api.send<unknown[]>('GET', '/trips')).length
  const again = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'Import trip' }).click()
  await (await again).setFiles({ name: 'trip.json', mimeType: 'application/json', buffer: Buffer.from('{"format": "tr') })
  await expect(page.getByRole('alert').first()).toBeVisible()
  expect((await api.send<unknown[]>('GET', '/trips')).length).toBe(count)
})
