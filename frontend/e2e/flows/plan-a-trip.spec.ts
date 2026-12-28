/** One person plans a trip from nothing, on a desktop and on a phone. */
import { expect, expectNoSideways, openTrip, OSLO, test } from '../support/app'

test('plans a trip with bases, a hotel, a visit and a list', async ({ person }) => {
  const { page, api } = await person('Anna')
  await page.goto('/trips')
  await page.getByRole('button', { name: 'New trip' }).first().click()
  // Once it has opened, the dialog puts the cursor into the title, also when somebody types elsewhere already.
  await expect(page.getByRole('dialog')).not.toHaveClass(/-enter/)
  await expect(page.locator('#trip-title')).toBeFocused()
  await page.locator('#trip-title').fill('Fjords')
  await page.locator('#trip-start').fill('27.03.2027')
  await page.keyboard.press('Tab')
  await page.locator('#trip-title').click()
  await expectNoSideways(page)
  await page.getByRole('button', { name: 'Create', exact: true }).click()
  await page.waitForURL(/\/trips\/[0-9a-f-]{36}/)
  const id = new URL(page.url()).pathname.split('/').pop()!

  // Two bases through the search; the second one follows from the nights at the first.
  for (const name of ['Oslo', 'Bergen']) {
    const search = page.getByLabel('Search a place, hotel, street or address').first()
    await search.fill(name)
    await page.getByRole('option', { name: new RegExp(name) }).first().click()
    await page.getByRole('button', { name: 'Add base', exact: true }).click()
    const dialog = page.getByRole('dialog')
    await dialog.locator('#stop-nights').fill('2')
    await dialog.locator('#stop-nights').press('Tab')
    await expectNoSideways(page)
    await dialog.locator('button[type="submit"]').click()
    await expect(dialog).toBeHidden()
  }
  let trip = await api.trip(id)
  // The clocks change on 28 March, which must not cost or add a day.
  expect(trip.stops.map((s) => [s.place.name, s.arrives_on, s.departs_on])).toEqual([
    ['Oslo', '2027-03-27', '2027-03-29'],
    ['Bergen', '2027-03-29', '2027-03-31'],
  ])
  await expect(page.getByText('Day 5', { exact: true })).toBeVisible()
  await expect(page.getByText('Day 6', { exact: true })).toHaveCount(0)

  // A hotel with its confirmation number.
  await page.getByRole('tab', { name: 'Bookings' }).click()
  await page.getByRole('button', { name: 'Add a hotel' }).click()
  const hotel = page.getByRole('dialog')
  await hotel.locator('#item-title').fill('Harbour hotel')
  await hotel.locator('#booking-number').fill('ABC-123')
  await hotel.locator('#booking-price').fill('180')
  await hotel.locator('button[type="submit"]').click()
  await expect(hotel).toBeHidden()
  await expect(page.getByText('Harbour hotel').filter({ visible: true }).first()).toBeVisible()

  // A visit on the second day.
  await page.getByRole('tab', { name: 'Days' }).click()
  await page.getByRole('button', { name: 'Add a visit or something else to day 2' }).click()
  const visit = page.getByRole('dialog')
  await visit.locator('#item-title').fill('Opera house')
  await visit.locator('button[type="submit"]').click()
  await expect(visit).toBeHidden()

  await page.getByRole('tab', { name: 'Lists' }).click()
  await page.getByRole('button', { name: 'Packing list' }).click()
  await page.getByRole('textbox', { name: 'New entry' }).fill('Rain jacket')
  await page.keyboard.press('Enter')
  await expect(page.getByText('Rain jacket')).toBeVisible()

  trip = await api.trip(id)
  expect(trip.items.map((i) => [i.title, i.start_date]).sort()).toEqual([
    ['Harbour hotel', '2027-03-27'],
    ['Opera house', '2027-03-28'],
  ])
  expect(trip.lists[0]?.entries[0]?.text).toBe('Rain jacket')

  await page.reload()
  await expect(page.getByText('Opera house').filter({ visible: true }).first()).toBeVisible()
  await expect(page.locator('.maplibregl-ctrl-attrib')).toBeVisible()
  await expectNoSideways(page)
})

for (const timezoneId of ['Pacific/Auckland', 'America/Los_Angeles']) {
  test.describe(`far from home, in ${timezoneId}`, () => {
    test.use({ timezoneId })
    test('shows the same days and times', async ({ person }) => {
      const { page, api } = await person('Anna')
      let trip = await api.createTrip({ start_date: '2027-12-30' })
      trip = await api.change(trip, 'POST', '/stops', { place: OSLO, nights: 3 })
      await api.change(trip, 'POST', '/items', { kind: 'activity', title: 'Fireworks', start_date: '2027-12-31', start_time: '23:30' })
      await openTrip(page, trip.id)
      const second = page.locator('.day').filter({ hasText: 'Fireworks' })
      await expect(second).toContainText('Day 2')
      await expect(second).toContainText('31.12.2027')
      await expect(second).toContainText('23:30')
      await expect(page.locator('.day').last()).toContainText('02.01.2028')
    })
  })
}

test('orders a day by dragging and keeps the order', async ({ person, isMobile }) => {
  test.skip(isMobile, 'A phone moves entries with the buttons of the opened card.')
  const { page, api } = await person('Anna')
  let trip = await api.createTrip({ start_date: '2027-05-17' })
  trip = await api.change(trip, 'POST', '/stops', { place: OSLO, nights: 1 })
  for (const title of ['Museum', 'Harbour']) {
    trip = await api.change(trip, 'POST', '/items', { kind: 'activity', title, start_date: '2027-05-17' })
  }
  await openTrip(page, trip.id)
  const day = page.locator('.day').first()
  await expect(day.locator('.item-title')).toHaveText(['Museum', 'Harbour'])
  await day.locator('.entry').filter({ hasText: 'Harbour' }).locator('.handle').dragTo(day.locator('.entry').filter({ hasText: 'Museum' }), { targetPosition: { x: 20, y: 3 } })
  await expect(day.locator('.item-title')).toHaveText(['Harbour', 'Museum'])
  await page.reload()
  await expect(day.locator('.item-title')).toHaveText(['Harbour', 'Museum'])
})
