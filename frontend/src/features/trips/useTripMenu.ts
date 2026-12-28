/** The menu of the open trip, with what each entry does and who may see it. */
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import type { MenuItem } from 'openvue/menuitem'

import { Permission } from '@/core/auth/permissions'
import { useAppToast } from '@/core/composables/useAppToast'
import { useCurrentUserStore } from '@/core/stores/currentUserStore'
import { usePublicInfoStore } from '@/core/stores/publicInfoStore'
import { exportTrip, importGpx } from '@/features/trips/api/trips'
import { useTripChanges, useTripStore } from '@/features/trips/tripStore'
import type { Trip } from '@/features/trips/types'
import { useTripRemoval } from '@/features/trips/useTripRemoval'
import { downloadBlob, pickFiles } from '@/shared/composables/fileTransfer'

type MenuDialog = 'trip' | 'people' | 'shares' | 'duplicate' | 'offline'

export function useTripMenu(options: {
  openDialog: (dialog: MenuDialog) => void
  openNearby: () => void
  /** Called with the trip after a GPX file brought new places in. */
  onImported: (trip: Trip) => void
}) {
  const { openDialog, openNearby, onImported } = options
  const { t } = useI18n()
  const router = useRouter()
  const toast = useAppToast()
  const store = useTripStore()
  const currentUser = useCurrentUserStore()
  const publicInfo = usePublicInfoStore()
  const change = useTripChanges()
  const { leave, removeTrip } = useTripRemoval()

  async function download(format: 'tri' | 'gpx' | 'ics') {
    const { trip } = store
    if (!trip) return
    try {
      downloadBlob(await exportTrip(trip.id, format), `${trip.title}.${format}`)
    } catch (error) {
      toast.error(error)
    }
  }

  async function upload() {
    const [file] = await pickFiles('.gpx,application/gpx+xml')
    if (!file) return
    const next = await change((id, version) => importGpx(id, version, file))
    if (next) {
      toast.success(t('trips.imported'))
      onImported(next)
    }
  }

  const print = () => router.push({ name: 'trip-print', params: { id: store.trip!.id } })

  return computed<MenuItem[]>(() => {
    const { trip, canEdit, isOwner, fromDevice } = store
    if (!trip) return []
    const entry = (shown: boolean, key: string, icon: string, command: () => unknown): MenuItem[] =>
      shown ? [{ label: t(`trips.menu.${key}`), icon: `mdi ${icon}`, command: () => void command() }] : []
    const online = !fromDevice
    const mayShare = isOwner && publicInfo.info?.features.public_links !== false
    const mayDuplicate = online && currentUser.hasPermission(Permission.WRITE_TRIPS)
    const isMember = online && !!trip.role
    return [
      ...entry(canEdit, 'edit', 'mdi-pencil', () => openDialog('trip')),
      ...entry(canEdit && !!trip.stops.length, 'nearby', 'mdi-map-search-outline', openNearby),
      ...entry(online, 'people', 'mdi-account-multiple-outline', () => openDialog('people')),
      ...entry(mayShare, 'share', 'mdi-share-variant-outline', () => openDialog('shares')),
      { separator: true },
      ...entry(true, 'print', 'mdi-printer-outline', print),
      ...entry(true, 'offline', 'mdi-cellphone-arrow-down', () => openDialog('offline')),
      ...entry(online, 'export', 'mdi-download', () => download('tri')),
      ...entry(online, 'gpx', 'mdi-navigation-variant-outline', () => download('gpx')),
      ...entry(online, 'ics', 'mdi-calendar-export-outline', () => download('ics')),
      ...entry(canEdit, 'importGpx', 'mdi-upload', upload),
      ...entry(mayDuplicate, 'duplicate', 'mdi-content-copy', () => openDialog('duplicate')),
      ...(isMember ? [{ separator: true }] : []),
      ...entry(isMember && trip.members.length > 1, 'leave', 'mdi-exit-to-app', leave),
      ...entry(isOwner, 'delete', 'mdi-delete-outline', removeTrip),
    ]
  })
}
