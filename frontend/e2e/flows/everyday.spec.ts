/** What happens around planning: no connection, paper, awkward text, no mouse, and leaving. */
import { expect, expectNoSideways, join, openTrip, OSLO, test, WEB, CSRF } from '../support/app'

test('reads a kept trip without a connection, and never after signing out', async ({ person }) => {
  const { page, api, context } = await person('Anna')
  let trip = await api.createTrip({ title: 'Kept tour', start_date: '2027-05-17' })
  trip = await api.change(trip, 'POST', '/stops', { place: OSLO, nights: 2 })
  await openTrip(page, trip.id)
  // The app itself is only there without a connection once its service worker runs.
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined))
  await page.getByRole('button', { name: 'More actions' }).click()
  await page.getByRole('menuitem', { name: 'Keep on this device' }).click()
  await page.getByRole('button', { name: 'Keep trip' }).click()
  await expect(page.getByText('The trip is on this device.').first()).toBeVisible()
  await page.keyboard.press('Escape')
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Kept tour' })).toBeVisible()

  await context.setOffline(true)
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Kept tour' })).toBeVisible()
  await expect(page.getByText('This is the copy on your device')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Add a visit or something else to day 1' })).toHaveCount(0)

  await context.setOffline(false)
  await page.reload()
  await expect(page.getByText('This is the copy on your device')).toHaveCount(0)
  await page.goto('/')
  await page.getByRole('button', { name: /Anna|Account|Profile|menu/i }).last().click()
  await page.getByText(/Sign out|Log out/).filter({ visible: true }).first().click()
  await page.waitForURL(/login/)
  expect(await page.evaluate(async () => (await caches.keys()).filter((name) => name.startsWith('offline-')))).toEqual([])
})

test('deletes a kept trip once the device was signed out from elsewhere', async ({ person, admin }) => {
  const { page, api } = await person('Anna')
  let trip = await api.createTrip({ title: 'Lost phone', start_date: '2027-05-17' })
  trip = await api.change(trip, 'POST', '/stops', { place: OSLO, nights: 2 })
  await openTrip(page, trip.id)
  await page.getByRole('button', { name: 'More actions' }).click()
  await page.getByRole('menuitem', { name: 'Keep on this device' }).click()
  await page.getByRole('button', { name: 'Keep trip' }).click()
  await expect(page.getByText('The trip is on this device.').first()).toBeVisible()
  const kept = () => page.evaluate(async () => (await caches.keys()).filter((name) => name.startsWith('offline-')).length)
  expect(await kept()).toBe(1)

  const { id } = await api.send<{ id: string }>('GET', '/users/me')
  await admin.send('POST', `/users/${id}/logout`, undefined, 204)
  await page.reload()
  await page.waitForURL(/login/)
  await expect.poll(kept).toBe(0)
})

test('prints the whole plan without buttons', async ({ person, isMobile }) => {
  test.skip(isMobile, 'Paper has one size.')
  const { page, api } = await person('Anna')
  let trip = await api.createTrip({ title: 'Paper tour', start_date: '2027-05-17' })
  trip = await api.change(trip, 'POST', '/stops', { place: OSLO, nights: 3 })
  trip = await api.change(trip, 'POST', '/items', {
    kind: 'stay', title: 'Harbour hotel', start_date: '2027-05-17', end_date: '2027-05-20', note: `${'Long note. '.repeat(400)}THE END`,
    booking: { status: 'booked', confirmation: 'ABC-123', price: '180.00' },
  })
  await page.goto(`/trips/${trip.id}/print`)
  await expect(page.getByRole('heading', { name: 'Paper tour' })).toBeVisible()
  await page.emulateMedia({ media: 'print' })
  for (const day of [1, 2, 3, 4]) await expect(page.getByRole('heading', { name: new RegExp(`Day ${day}\\b`) })).toBeVisible()
  await expect(page.getByText('THE END')).toBeVisible()
  await expect(page.getByText('ABC-123').first()).toBeVisible()
  await expect(page.getByRole('button', { name: 'Print' })).toBeHidden()
  await expect(page.getByRole('navigation')).toHaveCount(0)
})

test('survives long and hostile text on every page', async ({ person }) => {
  const { page, api } = await person('Anna')
  const long = 'Llanfairpwllgwyngyll'.repeat(9)
  const evil = '<img src=x onerror="alert(1)"><script>alert(2)</script>'
  page.on('dialog', () => {
    throw new Error('Text of a trip ran as a script.')
  })
  let trip = await api.createTrip({ title: long, start_date: '2027-05-17', description: evil })
  trip = await api.change(trip, 'POST', '/stops', { place: { ...OSLO, name: long }, nights: 1, note: evil })
  const item = { kind: 'activity', title: `${evil} שלום 🚆`, start_date: '2027-05-17', note: `${evil}\n\n[click](javascript:alert(3))\n\n**bold** ${long}` }
  trip = await api.change(trip, 'POST', '/items', item)
  trip = await api.change(trip, 'POST', '/lists', { title: long, kind: 'todo', entries: [{ text: long }, { text: evil }] })
  const refused = await api.http.fetch(`${WEB}/trips/${trip.id}/items?version=${trip.version}`, { method: 'POST', headers: CSRF, data: { ...item, url: 'javascript:alert(4)' } })
  expect(refused.status()).toBe(422)
  for (const path of ['/', '/trips', `/trips/${trip.id}`, `/trips/${trip.id}/print`, '/bookings']) {
    await page.goto(path)
    await page.waitForLoadState('networkidle').catch(() => undefined)
    await expectNoSideways(page)
    expect(await page.locator('a[href^="javascript"], img[src="x"]').count()).toBe(0)
  }
  await openTrip(page, trip.id)
  for (const tab of ['Days', 'Bases', 'Bookings', 'Ideas', 'Lists', 'Photos']) {
    await page.getByRole('tab', { name: tab }).click()
    await expectNoSideways(page)
  }
})

test('plans without a mouse', async ({ person, isMobile }) => {
  test.skip(isMobile, 'A phone has no keyboard.')
  const { page, api } = await person('Anna')
  let trip = await api.createTrip({ title: 'Keys only', start_date: '2027-05-17' })
  trip = await api.change(trip, 'POST', '/stops', { place: OSLO, nights: 1 })
  for (const title of ['Museum', 'Harbour']) trip = await api.change(trip, 'POST', '/items', { kind: 'activity', title, start_date: '2027-05-17' })
  await openTrip(page, trip.id)
  /** Tabs on until the named button has the focus. */
  const reach = async (name: string) => {
    for (let n = 0; n < 60; n++) {
      await page.keyboard.press('Tab')
      const at = await page.evaluate(() => document.activeElement?.getAttribute('aria-label') || document.activeElement?.textContent?.trim())
      if (at === name) return
    }
    throw new Error(`Tab never reaches "${name}".`)
  }
  await reach('Harbour')
  await page.keyboard.press('Enter')
  await reach('Earlier')
  await page.keyboard.press('Enter')
  await expect(page.locator('.day').first().locator('.item-title')).toHaveText(['Harbour', 'Museum'])

  // A dialog keeps the focus inside and gives it back.
  const add = page.getByRole('button', { name: 'Add a visit or something else to day 1' })
  await add.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('dialog')).toBeVisible()
  for (let n = 0; n < 40; n++) await page.keyboard.press('Tab')
  expect(await page.evaluate(() => !!document.activeElement?.closest('[role=dialog]'))).toBe(true)
  // The first Escape may only close a calendar that opened on the way.
  await expect(async () => {
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toBeHidden({ timeout: 500 })
  }).toPass()
  await expect(add).toBeFocused()
})

test('hands a shared trip on when an account goes', async ({ person, isMobile }) => {
  test.skip(isMobile, 'The same on every screen.')
  const [anna, ben] = [await person('Anna'), await person('Ben')]
  const alone = await anna.api.createTrip({ title: 'Mine alone' })
  const shared = await anna.api.createTrip({ title: 'Ours' })
  await join(anna, shared, ben, 'editor')
  await anna.page.goto('/profile')
  await expect(anna.page.getByRole('heading').first()).toBeVisible()
  const gone = await anna.api.http.fetch(`${WEB}/users/me`, { method: 'DELETE', headers: CSRF, data: { email: anna.email, password: anna.password } })
  expect([200, 204], await gone.text()).toContain(gone.status())
  const left = (await ben.api.trip(shared.id)) as unknown as { role: string }
  expect(left.role).toBe('owner')
  expect((await ben.api.http.get(`${WEB}/trips/${alone.id}`)).status()).toBe(404)
  expect((await anna.api.http.get(`${WEB}/users/me`)).status()).toBe(401)
})
