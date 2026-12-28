/** A public link in a browser that never signed in. */
import { expect, expectNoSideways, guard, OSLO, test } from '../support/app'

test('shows the plan to anyone with the link, and nothing private', async ({ person, browser, contextOptions, problems }) => {
  const { api, page } = await person('Anna')
  let trip = await api.createTrip({ title: 'Fjords for all', start_date: '2027-05-17' })
  trip = await api.change(trip, 'POST', '/stops', { place: OSLO, nights: 2, note: 'Private note' })
  trip = await api.change(trip, 'POST', '/items', {
    kind: 'stay', title: 'Harbour hotel', place: OSLO, start_date: '2027-05-17', end_date: '2027-05-19', note: 'Private note',
    booking: { status: 'booked', confirmation: 'SECRET-1', price: '180.00' },
  })
  await page.goto(`/trips/${trip.id}`)
  await page.getByRole('button', { name: 'More actions' }).click()
  await page.getByRole('menuitem', { name: 'Public links' }).click()
  const answer = page.waitForResponse((r) => r.url().includes('/shares') && r.request().method() === 'POST')
  await page.getByRole('button', { name: 'Create link' }).click()
  const { shares } = (await (await answer).json()) as { shares: { id: string; token: string }[] }
  const { id, token } = shares[0]!

  const context = await browser.newContext(contextOptions)
  await guard(context, problems)
  const stranger = await context.newPage()
  const loaded = stranger.waitForResponse((r) => r.url().endsWith(`/public/trips/${token}`))
  await stranger.goto(`/shared/trips/${token}`)
  const response = await loaded
  expect(response.headers()['cache-control']).toContain('no-store')
  expect(response.headers()['x-robots-tag']).toContain('noindex')
  await expect(stranger.getByRole('heading', { name: 'Fjords for all' })).toBeVisible()
  await expect(stranger.getByText('Harbour hotel').first()).toBeVisible()
  for (const text of [await stranger.locator('body').innerText(), await response.text()]) {
    for (const secret of ['SECRET-1', 'Private note', '180', 'Anna']) expect(text).not.toContain(secret)
  }
  expect(await context.cookies()).toEqual([])
  await expect(stranger.locator('.maplibregl-ctrl-attrib')).toBeVisible()
  await expectNoSideways(stranger)

  await api.change(await api.trip(trip.id), 'DELETE', `/shares/${id}`)
  await stranger.reload()
  await expect(stranger.getByText('This link is not valid any more.')).toBeVisible()
  await context.close()
})
