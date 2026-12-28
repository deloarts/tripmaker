/**
 * The app's navigation entries, shared by the sidebar and the phone's bottom
 * nav so both always offer the same places with the same permissions.
 */
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

import { ADMIN_PERMISSIONS } from '@/features/admin-settings/adminTabs'
import { useCurrentUserStore } from '@/core/stores/currentUserStore'

export interface NavEntry {
  to: string
  icon: string
  label: string
  /** Any one of these opens the entry; without, every signed-in user sees it. */
  permissions?: string[]
  /** Active only on the exact path, for the home page. */
  exact?: boolean
}

export interface NavGroup {
  key: string
  title?: string
  entries: NavEntry[]
}

export function useNavigation() {
  const { t } = useI18n()
  const currentUser = useCurrentUserStore()

  const visible = (entries: NavEntry[]) =>
    entries.filter(
      (entry) => !entry.permissions || entry.permissions.some((p) => currentUser.hasPermission(p)),
    )

  // The sidebar's groups. The first one is the everyday places and has no
  // caption; a further group brings a `title`, shown above its entries. A
  // feature adds its entry here, and nowhere else.
  const groups = computed<NavGroup[]>(() =>
    [
      {
        key: 'main',
        entries: visible([
          { to: '/', icon: 'mdi-home-outline', label: t('nav.home'), exact: true },
          { to: '/trips', icon: 'mdi-map-outline', label: t('nav.trips') },
          { to: '/bookings', icon: 'mdi-ticket-confirmation-outline', label: t('nav.bookings') },
        ]),
      },
    ].filter((group) => group.entries.length),
  )

  // The admin area, behind the one icon at the sidebar's foot. Any permission
  // that opens one of its tabs shows it.
  const admin = computed<NavEntry | null>(() =>
    ADMIN_PERMISSIONS.some((p) => currentUser.hasPermission(p))
      ? { to: '/admin', icon: 'mdi-cog-outline', label: t('nav.admin'), permissions: ADMIN_PERMISSIONS }
      : null,
  )

  const account = computed<NavEntry>(() => ({
    to: '/account',
    icon: 'mdi-account-cog-outline',
    label: t('nav.account'),
  }))

  // The phone's bottom nav has room for the first four everyday places.
  // Everything else sits behind More.
  const bottom = computed(() => groups.value.find((g) => g.key === 'main')?.entries.slice(0, 4) ?? [])

  return { groups, admin, account, bottom }
}
