/** Asks before something of the trip is given up, and removes it after a yes. */
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { useConfirm } from 'openvue/useconfirm'

import { useAppToast } from '@/core/composables/useAppToast'
import { deleteItem, deleteStop, deleteTrip, discardDrafts, leaveTrip } from '@/features/trips/api/trips'
import { itemTitle } from '@/features/trips/format'
import { useTripChanges, useTripStore } from '@/features/trips/tripStore'
import type { Item, Stop } from '@/features/trips/types'

export function useTripRemoval() {
  const { t } = useI18n()
  const confirm = useConfirm()
  const router = useRouter()
  const toast = useAppToast()
  const store = useTripStore()
  const change = useTripChanges()

  function ask(message: string, label: string, accept: () => unknown) {
    confirm.require({
      message,
      header: t('common.confirm'),
      acceptProps: { label, severity: 'danger' },
      rejectProps: { label: t('common.cancel'), text: true },
      accept: () => void accept(),
    })
  }

  const removeStop = (stop: Stop) =>
    ask(t('trips.stop.deleteConfirm', { name: stop.place.name }), t('common.delete'), () =>
      change((id, version) => deleteStop(id, version, stop.id)),
    )
  const removeItem = (item: Item) =>
    ask(t('trips.item.deleteConfirm', { title: itemTitle(item) }), t('common.delete'), () =>
      change((id, version) => deleteItem(id, version, item.id)),
    )

  const removeDrafts = (count: number) =>
    ask(t('trips.drafts.deleteConfirm', count), t('common.delete'), () => change(discardDrafts))

  /** Gives up the whole trip and goes back to the list. */
  async function goAway(action: (id: string) => Promise<unknown>) {
    if (!store.trip) return
    try {
      await action(store.trip.id)
      await router.push({ name: 'trips' })
    } catch (error) {
      toast.error(error)
    }
  }
  const leave = () =>
    ask(t('trips.leaveConfirm', { title: store.trip?.title ?? '' }), t('trips.menu.leave'), () => goAway(leaveTrip))
  const removeTrip = () =>
    ask(t('trips.deleteConfirm', { title: store.trip?.title ?? '' }), t('common.delete'), () => goAway(deleteTrip))

  return { removeStop, removeItem, removeDrafts, removeTrip, leave }
}
