/**
 * Whether the instance is in maintenance mode, read from the public instance
 * info in the user's language. The shell's banner shows it; the admin's
 * maintenance section calls `refresh()` after a change so the banner follows
 * at once instead of on the next poll.
 */
import { ref } from 'vue'

import { publicApi } from '@/core/api/auth'
import type { Schemas } from '@/core/api/generated'
import { FALLBACK_LOCALE, type LocaleCode } from '@/core/i18n/locales'

export type PublicMaintenance = Schemas['PublicMaintenanceResponse']

const state = ref<PublicMaintenance | null>(null)
let lastLocale: LocaleCode = FALLBACK_LOCALE

async function refresh(locale: LocaleCode = lastLocale): Promise<void> {
  lastLocale = locale
  try {
    const info = (await publicApi.get<Schemas['PublicInfoResponse']>('/info', { params: { locale } })).data
    state.value = info.maintenance
  } catch {
    // An unreachable backend says nothing about maintenance; keep what we knew.
  }
}

export function useMaintenance() {
  return { maintenance: state, refresh }
}
