/**
 * What a click on the planner's map does: it picks a place, gives the open
 * item form its place, or adds a corner to the area that is being drawn.
 */
import { computed, ref, shallowRef, type Ref } from 'vue'
import { useI18n } from 'vue-i18n'

import { reverseGeocode } from '@/features/trips/api/trips'
import { cornerIndex, PICKED } from '@/features/trips/mapContent'
import { barePlace, placeRequest } from '@/features/trips/requests'
import { useTripStore } from '@/features/trips/tripStore'
import type { FoundPlace, ItemRequest, PlaceRequest } from '@/features/trips/types'
import { centreOf } from '@/shared/map/geometry'
import { useMapSourcesStore } from '@/shared/map/mapSourcesStore'
import type { LatLon } from '@/shared/map/types'

/** As many corners as the backend takes. */
const MAX_CORNERS = 500
const MIN_CORNERS = 3

export function useMapPicking(options: {
  itemForm: Ref<ItemRequest | null>
  /** Opens or closes the dialog of the item form, which is in the way of the map. */
  showForm: (visible: boolean) => void
  /** Brings the panel or the map to the front, which share the screen on a phone. */
  showPane: (pane: 'panel' | 'map') => void
  /** Called before a place is picked on the map. */
  onPick: () => void
}) {
  const { itemForm, showForm, showPane, onPick } = options
  const { t } = useI18n()
  const store = useTripStore()
  const sources = useMapSourcesStore()

  const picked = shallowRef<PlaceRequest | null>(null)
  const pickedLoading = ref(false)
  /** Clicks on the map go to the open form instead of a new place. */
  const mode = ref<'browse' | 'place' | 'draw'>('browse')
  const corners = ref<number[][]>([])
  /** Whether the corners make up an area yet. */
  const enclosed = computed(() => corners.value.length >= MIN_CORNERS)
  let lookup = 0

  /** Puts a pin where somebody clicked and names it once the service answers. */
  async function pinAt({ lat, lon }: LatLon): Promise<PlaceRequest> {
    const bare = barePlace(t('trips.place.unnamed'), lat, lon)
    if (!sources.capabilities.search) return bare
    try {
      const place = await reverseGeocode(lat, lon)
      // The pin stays where it was put; only the name comes from the service.
      return place ? { ...placeRequest(place), lat, lon } : bare
    } catch {
      return bare
    }
  }

  async function clickMap(point: LatLon) {
    if (!store.canEdit) return
    if (mode.value === 'draw') {
      if (corners.value.length < MAX_CORNERS) corners.value = [...corners.value, [point.lon, point.lat]]
      return
    }
    if (mode.value === 'place') {
      mode.value = 'browse'
      const place = await pinAt(point)
      if (itemForm.value) itemForm.value.place = place
      showForm(true)
      return
    }
    const mine = ++lookup
    onPick()
    picked.value = barePlace(t('trips.place.unnamed'), point.lat, point.lon)
    pickedLoading.value = true
    showPane('panel')
    const place = await pinAt(point)
    // A later click or a found place has taken over meanwhile.
    if (mine !== lookup) return
    pickedLoading.value = false
    if (picked.value) picked.value = place
  }

  function movePin(id: string, point: LatLon) {
    if (id === PICKED) {
      void clickMap(point)
      return
    }
    const moved = cornerIndex(id)
    if (moved === null) return
    corners.value = corners.value.map((corner, index) => (index === moved ? [point.lon, point.lat] : corner))
  }

  function pickFound(place: FoundPlace) {
    lookup++
    pickedLoading.value = false
    picked.value = placeRequest(place)
  }

  function clearPicked() {
    lookup++
    pickedLoading.value = false
    picked.value = null
  }

  function pickForItem() {
    showForm(false)
    mode.value = 'place'
    showPane('map')
  }

  function drawArea() {
    showForm(false)
    corners.value = []
    mode.value = 'draw'
    showPane('map')
  }

  function undoCorner() {
    corners.value = corners.value.slice(0, -1)
  }

  /** Goes back to the form, with the drawn shape if it is to be kept. */
  function endPicking(keep: boolean) {
    const form = itemForm.value
    if (keep && form && enclosed.value) {
      form.details.shape = corners.value
      form.place ??= { ...barePlace(form.title || t('trips.place.unnamed'), 0, 0), ...centreOf(corners.value) }
    }
    mode.value = 'browse'
    corners.value = []
    showForm(true)
  }

  return {
    picked,
    pickedLoading,
    mode,
    corners,
    enclosed,
    clickMap,
    movePin,
    pickFound,
    clearPicked,
    pickForItem,
    drawArea,
    undoCorner,
    endPicking,
  }
}
