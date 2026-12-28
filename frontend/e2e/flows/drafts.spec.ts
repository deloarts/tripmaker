/** What an AI agent proposes, and what a person makes of it. */
import { CSRF, expect, expectNoSideways, openTrip, OSLO, test, WEB, type TripAnswer } from '../support/app'

test('accepts and deletes drafts one by one and all at once', async ({ person }) => {
  const { page, api } = await person('Anna', ['write:trips', 'use:mcp', 'write:pat'])
  let trip: TripAnswer = await api.createTrip({ title: 'Norway', start_date: '2027-05-01' })
  trip = await api.change(trip, 'POST', '/stops', { place: OSLO, nights: 1 })
  trip = await api.change(trip, 'POST', '/items', { kind: 'activity', title: 'Mine', start_date: '2027-05-01' })

  await api.http.put(`${WEB}/users/me/consents/ai_agents`, { headers: CSRF })
  const expires_at = new Date(Date.now() + 86_400_000).toISOString()
  const { token } = await api.send<{ token: string }>('POST', '/users/me/personal-access-tokens', { name: 'agent', permissions: ['use:mcp', 'write:trips'], expires_at }, 201)
  for (const title of ['Opera', 'Sauna', 'Museum', 'Harbour']) {
    const args = { trip_id: trip.id, item: { kind: 'activity', title, start_date: '2027-05-01' } }
    const answer = await api.http.post('/api/v1/mcp', {
      headers: { Accept: 'application/json, text/event-stream', Authorization: `Bearer ${token}` },
      data: { jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'draft_item', arguments: args } },
    })
    expect(((await answer.json()) as { result: { isError: boolean } }).result.isError).toBe(false)
  }

  await openTrip(page, trip.id)
  const card = (title: string) => page.getByRole('article').filter({ hasText: title })
  await expect(page.getByText('An AI agent drafted 4 items.')).toBeVisible()
  await expectNoSideways(page)
  await card('Opera').getByRole('button', { name: 'Accept' }).click()
  await expect(card('Opera').getByText('Draft')).toHaveCount(0)

  await card('Sauna').getByRole('button', { name: 'Delete' }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click()
  await expect(card('Sauna')).toHaveCount(0)

  // Correcting a draft says that it accepts it as well.
  await card('Museum').getByRole('button', { name: /^Museum/ }).click()
  await card('Museum').getByRole('button', { name: 'Edit' }).click()
  await page.getByRole('button', { name: 'Save and accept' }).click()
  await expect(card('Museum').getByText('Draft')).toHaveCount(0)

  await page.getByRole('button', { name: 'Delete all' }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click()
  await expect(page.getByText('An AI agent drafted')).toHaveCount(0)
  const titles = (await api.trip(trip.id)).items.map((item) => item.title).sort()
  expect(titles).toEqual(['Mine', 'Museum', 'Opera'])
})
