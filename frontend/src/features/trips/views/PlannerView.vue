<script setup lang="ts">
/**
 * A trip on its map. The panel holds the days, the bases, the bookings, the
 * ideas, the lists and the photos; the map shows the same and adds places by
 * clicking. Everything works from the panel alone.
 */
import { computed, nextTick, onBeforeUnmount, ref, shallowRef, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import type { MenuMethods } from 'openvue/menu'

import { liveEventsUrl, useLiveEvents } from '@/core/api/liveEvents'
import { useAppToast } from '@/core/composables/useAppToast'
import { confirmDraft, confirmItem, updateStop, updateTrip } from '@/features/trips/api/trips'
import { BOOKING_KINDS, nightsOf } from '@/features/trips/bookings'
import CostSummary from '@/features/trips/components/CostSummary.vue'
import DaysTab from '@/features/trips/components/DaysTab.vue'
import DuplicateDialog from '@/features/trips/components/DuplicateDialog.vue'
import HintList from '@/features/trips/components/HintList.vue'
import ItemDialog from '@/features/trips/components/ItemDialog.vue'
import ItemList from '@/features/trips/components/ItemList.vue'
import LegDialog from '@/features/trips/components/LegDialog.vue'
import ListsTab from '@/features/trips/components/ListsTab.vue'
import NearbyPanel from '@/features/trips/components/NearbyPanel.vue'
import OfflineDialog from '@/features/trips/components/OfflineDialog.vue'
import PeopleDialog from '@/features/trips/components/PeopleDialog.vue'
import PhotosTab from '@/features/trips/components/PhotosTab.vue'
import PickedPlace from '@/features/trips/components/PickedPlace.vue'
import PlaceSearch from '@/features/trips/components/PlaceSearch.vue'
import PlannerFrame from '@/features/trips/components/PlannerFrame.vue'
import RouteTab from '@/features/trips/components/RouteTab.vue'
import SharesDialog from '@/features/trips/components/SharesDialog.vue'
import StopDialog from '@/features/trips/components/StopDialog.vue'
import TripDialog from '@/features/trips/components/TripDialog.vue'
import { formatSpan } from '@/features/trips/format'
import { bookingGroups, ideaGroups } from '@/features/trips/itemGroups'
import { itinerary, type Day, type ItemEntry } from '@/features/trips/itinerary'
import { itemIcon } from '@/features/trips/kinds'
import {
  cornerMarkers,
  drawnArea,
  foundIndex,
  foundMarkers,
  itemAreas,
  itemMarkers,
  joinCredits,
  legLines,
  markedId,
  pickedMarker,
  pointsAt,
  pointsOf,
  pointsOfDay,
  stopMarkers,
  transferLines,
  visitLinks,
} from '@/features/trips/mapContent'
import { placeRequest, stopRequest, tripRequest } from '@/features/trips/requests'
import { useTripChanges, useTripStore } from '@/features/trips/tripStore'
import type { FoundPlace, Item, Stop } from '@/features/trips/types'
import { useDayRound } from '@/features/trips/useDayRound'
import { useMapPicking } from '@/features/trips/useMapPicking'
import { usePlannerDialogs } from '@/features/trips/usePlannerDialogs'
import { useTripMenu } from '@/features/trips/useTripMenu'
import { useTripRemoval } from '@/features/trips/useTripRemoval'
import { useVisits } from '@/features/trips/useVisits'
import { baseOf, isOpenVisit, nearStop } from '@/features/trips/visits'
import EmptyState from '@/shared/components/EmptyState.vue'
import { useMapSourcesStore } from '@/shared/map/mapSourcesStore'
import TripMap from '@/shared/map/TripMap.vue'
import type { LatLon, MapMarker } from '@/shared/map/types'

const TABS = ['days', 'route', 'bookings', 'ideas', 'lists', 'photos'] as const
type Tab = (typeof TABS)[number]

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const toast = useAppToast()
const store = useTripStore()
const sources = useMapSourcesStore()
const change = useTripChanges()
const visits = useVisits()
const { removeStop, removeItem, removeDrafts, removeTrip } = useTripRemoval()

const map = useTemplateRef<InstanceType<typeof TripMap>>('map')
const frame = useTemplateRef<InstanceType<typeof PlannerFrame>>('frame')
const panel = useTemplateRef<HTMLElement>('panel')
const menu = useTemplateRef<MenuMethods>('menu')

const tripId = computed(() => String(route.params.id))
const trip = computed(() => store.trip)
const days = computed(() => (trip.value ? itinerary(trip.value) : []))
const tab = ref<Tab>('days')
const selected = ref<string | null>(null)
const showHints = ref(false)
const centre = shallowRef<LatLon | null>(null)
const found = ref<FoundPlace[]>([])
const nearby = ref(false)
const people = computed(() => trip.value?.members.filter((m) => m.accepted).length ?? 0)

const { shownDay, shown, computing, round, computeRound } = useDayRound(days)
const {
  open,
  editedStop,
  stopDay,
  stopStay,
  editedLeg,
  editedItem,
  itemForm,
  fixedKind,
  openStop,
  openStopFor,
  openLeg,
  openItem,
  newItem,
  book,
  bookReturn,
  addFound,
} = usePlannerDialogs()
const {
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
} = useMapPicking({
  itemForm,
  showForm: (visible) => (open.item = visible),
  showPane: (pane) => frame.value?.show(pane),
  onPick: () => (selected.value = null),
})
const menuItems = useTripMenu({
  openDialog: (dialog) => (open[dialog] = true),
  openNearby: () => {
    nearby.value = true
    frame.value?.show('panel')
  },
  onImported: (next) => map.value?.fit(pointsOf(next)),
})

// -- Loading and staying up to date ----------------------------------

void sources.load()
watch(
  tripId,
  async (id) => {
    selected.value = null
    clearPicked()
    found.value = []
    nearby.value = false
    shownDay.value = null
    await store.open(id)
    const wanted = route.query.item
    if (typeof wanted === 'string') reveal(wanted)
  },
  { immediate: true },
)

const eventsUrl = computed(() =>
  trip.value && !store.fromDevice ? liveEventsUrl(`/trips/${trip.value.id}/events`) : null,
)
useLiveEvents<{ version: number }>(eventsUrl, (event) => void store.heard(event?.version ?? null))
// A copy from the device gives way to the real trip once there is a connection.
const reconnect = () => void store.reload()
window.addEventListener('online', reconnect)
onBeforeUnmount(() => {
  window.removeEventListener('online', reconnect)
  store.close()
})

// -- What the map shows ----------------------------------------------

const markers = computed<MapMarker[]>(() => {
  if (!trip.value) return []
  if (mode.value === 'draw') return cornerMarkers(corners.value)
  return [
    ...itemMarkers(trip.value.items),
    ...foundMarkers(found.value),
    ...stopMarkers(trip.value.stops),
    ...(picked.value ? [pickedMarker(picked.value, store.canEdit)] : []),
  ]
})
const lines = computed(() => {
  if (!trip.value) return []
  const { legs, stops, items } = trip.value
  const road = round.value
    ? [{ id: 'round', points: round.value.geometry, dashed: false, tone: 'visit' as const }]
    : []
  return [
    ...legLines(legs),
    ...visitLinks(stops, items, shown.value),
    ...transferLines(days.value, shownDay.value, !!round.value),
    ...road,
  ]
})
const areas = computed(() =>
  mode.value === 'draw' ? [drawnArea(corners.value)] : itemAreas(trip.value?.items ?? []),
)
// Who computed what the trip holds, and what was asked just now.
const credit = computed(() =>
  joinCredits(trip.value?.credit, round.value || found.value.length ? sources.capabilities.credit : ''),
)

// The first look at a trip shows all of it; later changes leave the view alone.
watch(
  () => trip.value?.id,
  async (id) => {
    if (!id || !trip.value) return
    await nextTick()
    map.value?.fit(pointsOf(trip.value), false)
  },
)

const placeOf = (id: string): LatLon[] => (trip.value ? pointsAt(trip.value, id) : [])

watch(selected, (id) => {
  if (!id) return
  const points = placeOf(id)
  if (points.length === 1) map.value?.show(points[0]!)
  else if (points.length) map.value?.fit(points)
})

/** Opens the part of the panel that holds something and scrolls to it. */
function reveal(id: string) {
  const item = trip.value?.items.find((i) => i.id === id)
  if (item) {
    const anyDay = isOpenVisit(item)
    const holds: Partial<Record<Tab, boolean>> = {
      route: !!item.stop_id,
      days:
        !!item.start_date ||
        (anyDay && days.value.some((day) => day.arrivals.some((stop) => stop.id === item.stop_id))),
      bookings: !!item.booking,
      ideas: !item.start_date && !anyDay,
    }
    if (!holds[tab.value]) tab.value = holds.days ? 'days' : holds.ideas ? 'ideas' : 'route'
  } else if (tab.value !== 'days') {
    tab.value = 'route'
  }
  nearby.value = false
  selected.value = id
  frame.value?.show('panel')
  void nextTick(() => panel.value?.querySelector('.selected')?.scrollIntoView({ block: 'nearest' }))
}

function selectOnMap(pin: string) {
  const index = foundIndex(pin)
  if (index !== null) {
    const place = found.value[index]
    if (place) addFound(place, nearStop(trip.value?.stops ?? [], place))
    return
  }
  // Pins of a picked place or a drawn corner are at nothing the trip holds.
  const id = markedId(pin)
  if (placeOf(id).length) reveal(id)
}

function showDay(day: Day) {
  shownDay.value = shownDay.value === day.number ? null : day.number
  if (!shownDay.value) return
  const points = pointsOfDay(day)
  if (points.length) map.value?.fit(points)
}

function closeNearby() {
  nearby.value = false
  found.value = []
}

// -- Changing the plan -----------------------------------------------

/** Asks for a new stop from scratch, not at the place picked before. */
function newStop(day: string | null = null) {
  clearPicked()
  openStop(null, day)
}

function newStopFor(stay: Item) {
  clearPicked()
  openStopFor(stay)
}
/** Where the stop dialog starts: at the stay the stop is for, or at the picked place. */
const stopPlace = computed(() => {
  const stay = stopStay.value
  return stay?.place ? { ...placeRequest(stay.place), name: stay.title, hidden: false } : picked.value
})

const setNights = (stop: Stop, nights: number) =>
  change((id, version) => updateStop(id, version, stop.id, { ...stopRequest(stop), nights }))

const extendTo = (day: string) =>
  change((id, version) => updateTrip(id, version, { ...tripRequest(store.trip!), end_date: day }))

function showFound(place: FoundPlace) {
  pickFound(place)
  map.value?.show(place)
}

/**
 * Puts the picked place on a day, at a base for any day, or among the ideas.
 * A pin without a name is named in the form first.
 */
async function visitPicked(day: Day | null, stopId: string | null) {
  const place = picked.value
  if (!place) return
  const home = day ? nearStop(trip.value?.stops ?? [], place) : stopId
  if (place.name === t('trips.place.unnamed')) {
    const stop_id = (day && baseOf(day)?.id) ?? home
    newItem({ title: '', subtype: 'other', place, start_date: day?.date ?? null, stop_id })
    return
  }
  const id = await visits.add(place, day, home)
  if (id) added(id)
}

async function moveEntry(entry: ItemEntry, day: Day, index: number) {
  if (!(await visits.move(entry, day, index))) toast.info(t('trips.days.timesDecide'))
}

function added(id: string) {
  clearPicked()
  if (id) reveal(id)
}

const drafts = computed(() => trip.value?.items.filter((item) => item.draft).length ?? 0)
const acceptItem = (item: Item) => change((id, version) => confirmItem(id, version, item.id))

// -- The tabs --------------------------------------------------------

const booked = computed(() => bookingGroups(trip.value?.items ?? []))
const unplanned = computed(() => ideaGroups(trip.value?.stops ?? [], trip.value?.items ?? []))
</script>

<template>
  <EmptyState
    v-if="store.missing"
    class="planner-missing"
    icon="mdi mdi-map-marker-off-outline"
    :message="store.missing === 'not_found' ? t('trips.notFound') : t('trips.failed')"
  >
    <Button v-if="store.missing === 'failed'" :label="t('trips.retry')" @click="store.reload()" />
    <Button outlined :label="t('trips.title')" @click="router.push({ name: 'trips' })" />
  </EmptyState>
  <PlannerFrame v-else ref="frame">
    <template #panel>
      <div v-if="!trip" class="panel-loading" role="status">
        <Skeleton height="2rem" />
        <Skeleton v-for="n in 4" :key="n" height="3.5rem" />
        <span class="visually-hidden">{{ t('common.loading') }}</span>
      </div>
      <template v-else>
        <header class="panel-head">
          <div class="panel-row">
            <h1>{{ trip.title }}</h1>
            <Button
              icon="mdi mdi-dots-vertical"
              text
              rounded
              aria-haspopup="menu"
              :aria-label="t('trips.menu.label')"
              @click="menu?.toggle($event)"
            />
            <Menu ref="menu" :model="menuItems" popup />
          </div>
          <div class="panel-row panel-facts">
            <small class="text-muted">{{ formatSpan(trip.first_day, trip.last_day) }}</small>
            <Button
              v-if="people > 1"
              class="people-count"
              text
              size="small"
              icon="mdi mdi-account-multiple-outline"
              :label="String(people)"
              :aria-label="t('trips.menu.people')"
              @click="open.people = true"
            />
            <Button
              v-if="trip.hints.length"
              text
              size="small"
              severity="warn"
              icon="mdi mdi-alert-circle-outline"
              :label="t('trips.hints.title', trip.hints.length)"
              :aria-expanded="showHints"
              @click="showHints = !showHints"
            />
            <small class="saving" aria-live="polite">{{ store.pending ? t('trips.saving') : '' }}</small>
          </div>
          <Message v-if="store.fromDevice" severity="warn" size="small">{{ t('trips.fromDevice') }}</Message>
          <Message v-else-if="!store.canEdit" severity="secondary" size="small">
            {{ trip.role ? t('trips.readOnly') : t('trips.visiting') }}
          </Message>
          <Message v-if="trip.draft || drafts" severity="info" size="small">
            {{ trip.draft ? t('trips.drafts.trip') : t('trips.drafts.items', drafts) }}
            <div v-if="store.canEdit" class="draft-actions">
              <Button
                size="small"
                icon="mdi mdi-check"
                :label="trip.draft ? t('trips.drafts.acceptTrip') : t('trips.drafts.acceptAll')"
                @click="change(confirmDraft)"
              />
              <Button
                v-if="!trip.draft"
                size="small"
                text
                severity="danger"
                icon="mdi mdi-delete-outline"
                :label="t('trips.drafts.deleteAll')"
                @click="removeDrafts(drafts)"
              />
              <Button
                v-else-if="store.isOwner"
                size="small"
                text
                severity="danger"
                icon="mdi mdi-delete-outline"
                :label="t('trips.drafts.deleteTrip')"
                @click="removeTrip"
              />
            </div>
          </Message>
          <HintList
            v-if="showHints && trip.hints.length"
            :trip="trip"
            :editable="store.canEdit"
            @select="reveal"
            @set-nights="setNights"
            @add-place="newStopFor"
            @add-stop="newStop"
            @extend="extendTo"
          />
          <template v-if="store.canEdit && !nearby">
            <PlaceSearch v-if="sources.capabilities.search" :near="centre" @pick="showFound" />
            <div v-else class="panel-row">
              <small class="hint">{{ t('trips.search.off') }}</small>
              <Button
                size="small"
                outlined
                class="add-stop"
                icon="mdi mdi-plus"
                :label="t('trips.stop.add')"
                @click="newStop()"
              />
            </div>
          </template>
          <PickedPlace
            v-if="picked && store.canEdit"
            :place="picked"
            :days="days"
            :stops="trip.stops"
            :unit="trip.distance_unit"
            :loading="pickedLoading"
            @add-stop="openStop(null)"
            @visit="visitPicked"
            @book="book($event, picked)"
            @close="clearPicked"
          />
        </header>
        <div v-if="nearby" class="panel-body">
          <NearbyPanel
            v-model:found="found"
            :trip="trip"
            :selected="selected"
            @close="closeNearby"
            @show="map?.show($event, 15)"
            @add="addFound"
          />
        </div>
        <Tabs v-else v-model:value="tab" class="panel-tabs" scrollable>
          <TabList :aria-label="t('trips.tabs.label')">
            <Tab v-for="name in TABS" :key="name" :value="name">{{ t(`trips.tabs.${name}`) }}</Tab>
          </TabList>
          <div ref="panel" class="panel-body" :class="{ ground: tab === 'days' && days.length }">
            <TabPanel value="days">
              <DaysTab
                v-model:selected="selected"
                :trip="trip"
                :editable="store.canEdit"
                :shown-day="shownDay"
                :round="round"
                :can-compute="sources.capabilities.routes && !store.fromDevice"
                :computing="computing"
                @move-entry="moveEntry"
                @edit-stop="openStop"
                @remove-stop="removeStop"
                @compute-round="computeRound"
                @add-item="(day, stopId) => newItem({ start_date: day, stop_id: stopId })"
                @edit-item="openItem"
                @remove-item="removeItem"
                @accept-item="acceptItem"
                @add-stop="newStop"
                @show-day="showDay"
                @set-start="open.trip = true"
              />
            </TabPanel>
            <TabPanel value="route">
              <RouteTab
                v-model:selected="selected"
                :trip="trip"
                :editable="store.canEdit"
                @edit-stop="openStop"
                @remove-stop="removeStop"
                @edit-leg="openLeg"
                @add-item="newItem({ stop_id: $event.id })"
                @edit-item="openItem"
                @remove-item="removeItem"
                @accept-item="acceptItem"
              />
            </TabPanel>
            <TabPanel value="bookings">
              <div class="tab-stack">
                <div v-if="store.canEdit" class="book-actions">
                  <Button
                    v-for="kind in BOOKING_KINDS"
                    :key="kind"
                    size="small"
                    outlined
                    :icon="`mdi ${itemIcon({ kind })}`"
                    :label="t(`trips.booking.kinds.${kind}`)"
                    :aria-label="t(`trips.booking.add.${kind}`)"
                    @click="book(kind)"
                  />
                </div>
                <p v-if="!booked.length" class="empty-note">{{ t('trips.booking.none') }}</p>
                <ItemList
                  v-model:selected="selected"
                  :groups="booked"
                  :editable="store.canEdit"
                  returnable
                  @add-return="bookReturn"
                  @edit-item="openItem"
                  @remove-item="removeItem"
                  @accept-item="acceptItem"
                />
                <CostSummary :costs="trip.costs" />
              </div>
            </TabPanel>
            <TabPanel value="ideas">
              <div class="tab-stack">
                <p class="hint">{{ unplanned.length ? t('trips.ideas.hint') : t('trips.ideas.empty') }}</p>
                <ItemList
                  v-model:selected="selected"
                  :groups="unplanned"
                  :editable="store.canEdit"
                  @edit-item="openItem"
                  @remove-item="removeItem"
                  @accept-item="acceptItem"
                />
                <div v-if="store.canEdit">
                  <Button size="small" outlined icon="mdi mdi-plus" :label="t('trips.item.create')" @click="newItem()" />
                </div>
              </div>
            </TabPanel>
            <TabPanel value="lists">
              <ListsTab :lists="trip.lists" :editable="store.canEdit" />
            </TabPanel>
            <TabPanel value="photos">
              <PhotosTab :photos="trip.photos" :editable="store.canEdit" />
            </TabPanel>
          </div>
        </Tabs>
      </template>
    </template>

    <template #map="{ covered }">
      <TripMap
        ref="map"
        :markers="markers"
        :lines="lines"
        :areas="areas"
        :start="trip ? pointsOf(trip) : []"
        :selected="selected"
        :padding="covered"
        :credit="credit"
        :picking="mode !== 'browse'"
        @select="selectOnMap"
        @pick="clickMap"
        @move="movePin"
        @rest="(point) => (centre = point)"
      >
        <div v-if="mode !== 'browse'" class="map-mode" role="status">
          <p>{{ mode === 'draw' ? t('trips.item.drawHint') : t('trips.search.pickHint') }}</p>
          <div class="map-mode-actions">
            <template v-if="mode === 'draw'">
              <Button size="small" :label="t('trips.item.drawDone')" :disabled="!enclosed" @click="endPicking(true)" />
              <Button size="small" text :label="t('trips.item.drawUndo')" :disabled="!corners.length" @click="undoCorner" />
            </template>
            <Button size="small" text :label="t('common.cancel')" @click="endPicking(false)" />
          </div>
        </div>
      </TripMap>
    </template>
  </PlannerFrame>

  <template v-if="trip">
    <TripDialog v-model:visible="open.trip" :trip="trip" />
    <StopDialog
      v-model:visible="open.stop"
      :stop="editedStop"
      :place="stopPlace"
      :day="stopDay"
      :nights="stopStay ? nightsOf(stopStay) : undefined"
      :near="stopStay?.place"
      @saved="added"
    />
    <LegDialog v-model:visible="open.leg" :leg="editedLeg" />
    <ItemDialog
      v-model:visible="open.item"
      v-model:form="itemForm"
      :item-id="editedItem?.id ?? null"
      :fixed-kind="fixedKind"
      :draft="editedItem?.draft"
      :documents="editedItem?.documents ?? []"
      @saved="added"
      @pick-on-map="pickForItem"
      @draw="drawArea"
    />
    <PeopleDialog v-model:visible="open.people" :trip="trip" :owner="store.isOwner" />
    <SharesDialog v-if="store.isOwner" v-model:visible="open.shares" :trip="trip" />
    <DuplicateDialog v-model:visible="open.duplicate" :trip="trip" />
    <OfflineDialog v-model:visible="open.offline" :trip="trip" />
  </template>
</template>

<style scoped lang="scss">
.planner-missing {
  height: 100%;
}

.panel-loading {
  display: grid;
  gap: var(--space-3);
  padding: var(--space-4);
}

.panel-head {
  display: grid;
  flex: none;
  gap: var(--space-2);
  padding: 0 var(--space-3) var(--space-2);

  h1 {
    flex: 1;
    min-width: 0;
    font-size: var(--font-size-xl);
    overflow-wrap: anywhere;
  }
}

.add-stop {
  flex: none;
}

.draft-actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
  margin-top: var(--space-2);
}

.panel-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2);
}

.panel-facts {
  flex-wrap: wrap;
  justify-content: flex-start;
}

.saving {
  margin-inline-start: auto;
  color: var(--p-text-muted-color);
}

.panel-tabs {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
}

.panel-body {
  flex: 1;
  min-height: 0;
  padding: var(--space-3);
  overflow: hidden auto;

  &.ground {
    background: var(--card-ground);
  }
}

.book-actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
}

.tab-stack {
  display: grid;
  gap: var(--space-4);
}

.map-mode {
  position: absolute;
  top: var(--space-3);
  left: var(--space-3);
  z-index: 2;
  display: grid;
  gap: var(--space-2);
  max-width: min(22rem, calc(100% - 5rem));
  padding: var(--space-3);
  background: var(--p-content-background);
  border-radius: var(--p-content-border-radius);
  box-shadow: var(--shadow-lg);
}

.map-mode-actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-1);
}

@media (min-width: $bp-sm) {
  .panel-head {
    padding-top: var(--space-3);
  }
}
</style>
