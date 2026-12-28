/** The documents of a booking, which open inside the app and travel with the trip's file. */
import { CSRF, expect, openTrip, OSLO, test, WEB, type TripAnswer } from '../support/app'

const IMAGE = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAoAAAAKCAIAAAACUFjqAAAAEklEQVR4nGP4z8CAB+GTG8HSALfKY52fTcuYAAAAAElFTkSuQmCC', 'base64')
const PDF = Buffer.from(
  '%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n' +
    '3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 200 200]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n',
)

test('opens documents in a dialog, also after an export and import', async ({ person }) => {
  const { page, api } = await person('Anna')
  const upload = async (name: string, mimeType: string, buffer: Buffer) => {
    const answer = await api.http.post(`${WEB}/files`, { headers: CSRF, multipart: { file: { name, mimeType, buffer } } })
    expect(answer.ok(), await answer.text()).toBe(true)
    return ((await answer.json()) as { id: string }).id
  }
  const document_ids = [await upload('voucher.png', 'image/png', IMAGE), await upload('ticket.pdf', 'application/pdf', PDF)]
  let trip: TripAnswer = await api.createTrip({ title: 'Norway', start_date: '2027-05-01' })
  trip = await api.change(trip, 'POST', '/stops', { place: OSLO, nights: 2 })
  trip = await api.change(trip, 'POST', '/items', { kind: 'activity', title: 'Museum', start_date: '2027-05-01', document_ids })

  const showsBoth = async () => {
    await page.getByRole('button', { name: /^Museum/ }).first().click()
    await page.getByRole('button', { name: /voucher/ }).click()
    const picture = page.getByRole('dialog').getByRole('img')
    await expect(picture).toBeVisible()
    await expect.poll(() => picture.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBe(10)
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toBeHidden()
    await page.getByRole('button', { name: /ticket/ }).click()
    await expect(page.getByRole('dialog').locator('iframe')).toHaveAttribute('src', /^blob:/)
    await page.keyboard.press('Escape')
  }
  await openTrip(page, trip.id)
  await showsBoth()

  const exported = await api.http.get(`${WEB}/trips/${trip.id}/export.tri`)
  await page.goto('/trips')
  const choose = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'Import trip' }).click()
  await (await choose).setFiles({ name: 'norway.tri', mimeType: 'application/octet-stream', buffer: await exported.body() })
  await page.waitForURL(/\/trips\/[0-9a-f-]{36}/)
  await showsBoth()
})
