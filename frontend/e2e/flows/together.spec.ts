/** Two people in one trip: live changes, clashes, roles, and somebody who only looks. */
import { expect, join, openTrip, OSLO, test, WEB, CSRF } from '../support/app'

const STAY = {
  kind: 'stay',
  title: 'Harbour hotel',
  place: OSLO,
  start_date: '2027-05-17',
  end_date: '2027-05-18',
  booking: { status: 'booked', confirmation: 'SECRET-1', price: '180.00', contact: 'Secret contact' },
}

test('sees changes of the other at once and loses none of them', async ({ person }) => {
  const [anna, ben] = [await person('Anna'), await person('Ben')]
  let trip = await anna.api.createTrip({ start_date: '2027-05-17' })
  trip = await anna.api.change(trip, 'POST', '/stops', { place: OSLO, nights: 2 })
  trip = await join(anna, trip, ben, 'editor')
  await openTrip(ben.page, trip.id)
  await openTrip(anna.page, trip.id)

  // Anna adds something and Ben sees it without a reload.
  trip = await anna.api.change(trip, 'POST', '/items', { kind: 'activity', title: 'Opera house', start_date: '2027-05-17' })
  await expect(ben.page.getByText('Opera house')).toBeVisible()
  await expect(anna.page.getByText('Opera house')).toBeVisible()

  // Of two saves based on the same version one is refused, never merged silently.
  const save = (who: typeof anna, title: string) =>
    who.api.http.fetch(`${WEB}/trips/${trip.id}?version=${trip.version}`, { method: 'PUT', headers: CSRF, data: { title, currency: 'EUR', start_date: '2027-05-17' } })
  const answers = await Promise.all([save(anna, 'By Anna'), save(ben, 'By Ben')])
  expect(answers.map((a) => a.status()).sort()).toEqual([200, 409])
  const now = await anna.api.trip(trip.id)
  expect(now.version).toBe(trip.version + 1)
  await expect(ben.page.getByRole('heading', { name: now.title })).toBeVisible()

  // Whoever is removed gets nothing of the trip any more.
  const members = await anna.api.send<{ members: { id: string; name?: string; role: string }[] }>('GET', `/trips/${trip.id}`)
  const guest = members.members.find((m) => m.role === 'editor')!
  await anna.api.change(now, 'DELETE', `/members/${guest.id}`)
  await ben.page.reload()
  await expect(ben.page.getByText('This trip does not exist, or you are not part of it.')).toBeVisible()
  await expect(ben.page.getByText('Opera house')).toHaveCount(0)
})

test('shows an open trip to others without what is private', async ({ person }) => {
  const [anna, ben] = [await person('Anna'), await person('Ben')]
  let trip = await anna.api.createTrip({ title: 'Open tour', start_date: '2027-05-17', visibility: 'instance' })
  trip = await anna.api.change(trip, 'POST', '/stops', { place: OSLO, nights: 2 })
  trip = await anna.api.change(trip, 'POST', '/items', STAY)

  await ben.page.goto('/trips')
  await ben.page.getByRole('link', { name: 'Open tour' }).first().click()
  await expect(ben.page.getByText('You can look at this trip because it is open to everyone here.')).toBeVisible()
  await expect(ben.page.getByText('Harbour hotel').first()).toBeVisible()
  const answer = await ben.api.http.get(`${WEB}/trips/${trip.id}`)
  for (const text of [await ben.page.content(), await answer.text()]) {
    expect(text).not.toContain('SECRET-1')
    expect(text).not.toContain('Secret contact')
    expect(text).not.toContain('180.00')
  }
  await expect(ben.page.getByRole('button', { name: 'Add a visit or something else to day 1' })).toHaveCount(0)
  const forced = await ben.api.http.fetch(`${WEB}/trips/${trip.id}?version=${trip.version}`, { method: 'PUT', headers: CSRF, data: { title: 'Mine', currency: 'EUR' } })
  expect([403, 404]).toContain(forced.status())

  // A copy is the visitor's own and holds no booking.
  const copy = await ben.api.send('POST', `/trips/${trip.id}/duplicate`, { title: 'My copy' }, 201)
  expect(copy.items.map((i) => i.booking)).toEqual([null])
  expect((await ben.api.trip(copy.id)).title).toBe('My copy')

  // Closing the trip again closes it for the visitor.
  await anna.api.change(trip, 'PUT', '', { title: 'Open tour', currency: 'EUR', start_date: '2027-05-17', visibility: 'private' })
  await ben.page.reload()
  await expect(ben.page.getByText('This trip does not exist, or you are not part of it.')).toBeVisible()
})
