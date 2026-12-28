/**
 * What the flows share: accounts and trips made through the API, so every
 * test brings its own data and runs against any empty or used test instance,
 * and a browser that never reaches a map provider. Never point the flows at
 * an instance people use: they switch the map services off.
 */
import { createHmac, randomBytes } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { expect, request, test as base, type APIRequestContext, type BrowserContext, type Page } from '@playwright/test'

export const WEB = '/api/v1/web'
const BASE_URL = process.env.E2E_BASE_URL ?? 'http://localhost:5175'
export const CSRF = { 'X-Requested-With': 'tripmaker' }
// Outside test-results, which a fresh run may clear, and ignored with
// node_modules: the secret only belongs to the local test database.
export const TOTP_SECRET_FILE = 'node_modules/.cache/e2e-system-totp-secret'
// A worker that restarts after a failure goes on with the session, since a
// code works once and a few refused ones lock the account.
const SESSION_FILE = 'node_modules/.cache/e2e-system-session.json'
const PASSWORD = 'flows-password-1'

/** RFC 6238 code for a base32 secret, as an authenticator app shows it. */
export function totpCode(secret: string): string {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
  let bits = ''
  for (const char of secret.replace(/=+$/, '').toUpperCase()) {
    bits += alphabet.indexOf(char).toString(2).padStart(5, '0')
  }
  const key = Buffer.from(bits.match(/.{8}/g)!.map((byte) => parseInt(byte, 2)))
  const counter = Buffer.alloc(8)
  counter.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30_000)))
  const hmac = createHmac('sha1', key).update(counter).digest()
  const offset = hmac[hmac.length - 1]! & 0x0f
  const value = (hmac.readUInt32BE(offset) & 0x7fffffff) % 1_000_000
  return value.toString().padStart(6, '0')
}

export interface PlaceBody {
  name: string
  lat: number
  lon: number
  address?: string
  hidden?: boolean
}
export const OSLO: PlaceBody = { name: 'Oslo', lat: 59.9133, lon: 10.739 }
export const BERGEN: PlaceBody = { name: 'Bergen', lat: 60.3913, lon: 5.3221 }

/** The parts of a trip the flows look at. */
export interface TripAnswer {
  id: string
  version: number
  title: string
  status: string
  visibility: string
  last_day: string | null
  stops: { id: string; nights: number; arrives_on: string | null; departs_on: string | null; place: PlaceBody }[]
  items: { id: string; title: string; start_date: string | null; start_time: string | null; day_position: number | null; booking: { confirmation: string } | null }[]
  lists: { title: string; entries: { text: string; done: boolean }[] }[]
}

/** The API as one signed-in account. */
export class Api {
  constructor(readonly http: APIRequestContext) {}

  async send<T = TripAnswer>(method: string, path: string, data?: unknown, status = 200): Promise<T> {
    const answer = await this.http.fetch(`${WEB}${path}`, { method, headers: CSRF, data })
    expect(answer.status(), `${method} ${path}: ${(await answer.text()).slice(0, 500)}`).toBe(status)
    return (answer.status() === 204 ? null : await answer.json()) as T
  }

  trip = (id: string) => this.send('GET', `/trips/${id}`)

  createTrip = (values: Record<string, unknown> = {}) =>
    this.send('POST', '/trips', { title: 'Norway', currency: 'EUR', ...values }, 201)

  async change(trip: TripAnswer, method: string, path: string, data?: unknown): Promise<TripAnswer> {
    const answer = await this.send<TripAnswer | { trip: TripAnswer }>(method, `/trips/${trip.id}${path}?version=${trip.version}`, data)
    return 'trip' in answer ? answer.trip : answer
  }
}

async function signInAsSystem(http: APIRequestContext): Promise<void> {
  const login = await http.post('/api/v1/auth/login', { headers: CSRF, data: { login: 'system', password: process.env.E2E_ADMIN_PASSWORD ?? '' } })
  expect(login.ok(), await login.text()).toBe(true)
  const body = (await login.json()) as { partial_token: string | null; setup_token: string | null }
  if (body.setup_token) {
    const headers = { ...CSRF, Authorization: `Bearer ${body.setup_token}` }
    const { secret } = (await (await http.post(`${WEB}/users/me/totp/enroll`, { headers })).json()) as { secret: string }
    mkdirSync('node_modules/.cache', { recursive: true })
    writeFileSync(TOTP_SECRET_FILE, secret)
    const confirm = await http.post(`${WEB}/users/me/totp/confirm`, { headers, data: { code: totpCode(secret) } })
    expect(confirm.ok(), await confirm.text()).toBe(true)
  } else if (body.partial_token) {
    expect(existsSync(TOTP_SECRET_FILE), 'TOTP is set up but its secret is unknown; use a fresh database').toBe(true)
    const code = totpCode(readFileSync(TOTP_SECRET_FILE, 'utf8').trim())
    const totp = await http.post('/api/v1/auth/login/totp', { headers: CSRF, data: { partial_token: body.partial_token, code, trust_device: false } })
    expect(totp.ok(), await totp.text()).toBe(true)
  }
}

export interface Person {
  name: string
  email: string
  password: string
  api: Api
  context: BrowserContext
  page: Page
}

interface Problems {
  /** Hosts a page asked for besides the app itself. */
  outside: Set<string>
  /** Uncaught errors and answers of 500 and above. */
  errors: string[]
}

/** An empty map with a credit, so the flows see that it is shown. */
const STYLE = {
  version: 8,
  sources: { ground: { type: 'geojson', data: { type: 'FeatureCollection', features: [] }, attribution: 'Stand-in map' } },
  layers: [
    { id: 'ground', type: 'background', paint: { 'background-color': '#dde8e4' } },
    { id: 'land', type: 'fill', source: 'ground' },
  ],
}

/** Keeps a context off the internet and answers place searches itself. */
export async function guard(context: BrowserContext, problems: Problems): Promise<void> {
  const own = new URL(BASE_URL).host
  await context.route(
    (url) => url.protocol.startsWith('http') && url.host !== own,
    (route) => {
      problems.outside.add(new URL(route.request().url()).host)
      return route.fulfill({ json: STYLE })
    },
  )
  const found = (place: PlaceBody) => ({ address: `${place.name}, Norway`, country_code: 'NO', provider: 'photon', provider_id: place.name, category: '', website: '', phone: '', ...place })
  await context.route(/\/maps\/capabilities/, (route) => route.fulfill({ json: { search: true, routes: false, places: false, credit: '' } }))
  await context.route(/\/maps\/search/, (route) => {
    const text = decodeURIComponent(route.request().url()).toLowerCase()
    return route.fulfill({ json: [OSLO, BERGEN].filter((place) => text.includes(place.name.toLowerCase())).map(found) })
  })
  await context.route(/\/maps\/reverse/, (route) => route.fulfill({ json: found({ name: 'Voss', lat: 60.63, lon: 6.42 }) }))
  context.on('page', (page) => {
    page.on('pageerror', (error) => problems.errors.push(`${new URL(page.url()).pathname}: ${error.message}`))
    page.on('response', (answer) => {
      if (answer.status() >= 500) problems.errors.push(`${answer.status()} ${answer.url()}`)
    })
  })
}

export const test = base.extend<{ problems: Problems; person: (name: string, permissions?: string[]) => Promise<Person> }, { admin: Api }>({
  admin: [
    // Playwright reads the first parameter's shape, so it has to be a pattern even when empty.
    // oxlint-disable-next-line no-empty-pattern
    async ({}, use) => {
      const storageState = existsSync(SESSION_FILE) ? SESSION_FILE : undefined
      const http = await request.newContext({ baseURL: BASE_URL, storageState })
      if (!(await http.get(`${WEB}/users/me`)).ok()) await signInAsSystem(http)
      await http.storageState({ path: SESSION_FILE })
      const api = new Api(http)
      const { ors_api_key_set: _, ...services } = await api.send<Record<string, unknown>>('GET', '/settings/map-services')
      await api.send('PUT', '/settings/map-services', { ...services, geocoder: 'none', router: 'none', place_finder: 'none' })
      const features = await api.send<Record<string, unknown>>('GET', '/settings/features')
      await api.send('PUT', '/settings/features', { ...features, public_links: true })
      await use(api)
      await http.dispose()
    },
    { scope: 'worker' },
  ],
  // oxlint-disable-next-line no-empty-pattern
  problems: async ({}, use) => {
    const problems: Problems = { outside: new Set(), errors: [] }
    await use(problems)
    expect(problems.errors).toEqual([])
  },
  /** A new account, signed in through the login page in a browser of its own. */
  person: async ({ admin, browser, problems, contextOptions }, use) => {
    const contexts: BrowserContext[] = []
    await use(async (name, permissions = ['write:trips']) => {
      const email = `${name.toLowerCase()}-${randomBytes(4).toString('hex')}@example.com`
      await admin.send('POST', '/users', { full_name: name, email, password: PASSWORD, permissions }, 201)
      const context = await browser.newContext(contextOptions)
      contexts.push(context)
      await guard(context, problems)
      const page = await context.newPage()
      await page.goto('/login')
      await page.locator('#login-email').fill(email)
      await page.locator('#login-password').fill(PASSWORD)
      await page.keyboard.press('Enter')
      await page.waitForURL((url) => !url.pathname.startsWith('/login'))
      return { name, email, password: PASSWORD, api: new Api(context.request), context, page }
    })
    await Promise.all(contexts.map((context) => context.close()))
  },
})
export { expect }

/** Adds the account to the trip, as an invitation it accepts. */
export async function join(owner: Person, trip: TripAnswer, guest: Person, role: 'viewer' | 'editor'): Promise<TripAnswer> {
  const { id } = await guest.api.send<{ id: string }>('GET', '/users/me')
  await owner.api.change(trip, 'POST', '/members', { user_id: id, role })
  return guest.api.send('POST', `/trips/${trip.id}/accept`)
}

/** Opens a trip and waits until its plan is on screen. */
export async function openTrip(page: Page, id: string): Promise<void> {
  await page.goto(`/trips/${id}`)
  await expect(page.getByRole('tab', { name: 'Days' })).toBeVisible()
}

/** Nothing is wider than the screen, which on a phone would make the page slide. */
export async function expectNoSideways(page: Page): Promise<void> {
  const wider = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  expect(wider, 'pixels the page is too wide').toBeLessThanOrEqual(0)
}
