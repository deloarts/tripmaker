/**
 * The profile kept on the device while something is stored for offline use,
 * so the app can open without a connection. It grants nothing: the backend
 * checks the session with every request once there is one again.
 */
import type { CurrentUserResponse } from '@/core/types/user'
import { safeStorage } from '@/core/utils/safeStorage'

const KEY = 'offlineUser'
/** Every cache with copies for offline use has a name that starts with this. */
const CACHE_PREFIX = 'offline-'

async function dropCaches(): Promise<void> {
  try {
    if (!('caches' in globalThis)) return
    const names = await caches.keys()
    await Promise.all(names.filter((name) => name.startsWith(CACHE_PREFIX)).map((name) => caches.delete(name)))
  } catch {
    // Without access to the cache storage there is nothing stored in it.
  }
}
let current: CurrentUserResponse | null = null

export const offlineUser = {
  /** Called with every profile the backend answers, and kept only once something is stored. */
  seen(user: CurrentUserResponse): void {
    current = user
    const kept = this.read()
    // Somebody else signed in on this device: the copies are not theirs.
    if (kept && kept.id !== user.id) this.forget()
    if (safeStorage.get(KEY)) this.remember()
  },
  remember(): void {
    if (current) safeStorage.set(KEY, JSON.stringify(current))
  },
  /** Removes the profile and everything stored for offline use, on sign-out. */
  forget(): void {
    safeStorage.remove(KEY)
    void dropCaches()
  },
  read(): CurrentUserResponse | null {
    try {
      return JSON.parse(safeStorage.get(KEY) ?? 'null') as CurrentUserResponse | null
    } catch {
      return null
    }
  },
}
