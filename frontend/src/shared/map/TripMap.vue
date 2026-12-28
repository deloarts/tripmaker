<script setup lang="ts">
/**
 * The interactive map. It draws pins, lines and areas over the active map
 * type and reports what the user picks. Pins are real buttons, so they work
 * with a keyboard and a screen reader. A page must offer everything the map
 * does somewhere else as well, because a browser without WebGL only gets the
 * note this component shows instead.
 */
import { onBeforeUnmount, onMounted, ref, shallowRef, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'

import { useLayoutStore } from '@/core/stores/layoutStore'

import { boundsOf, wrapLon } from './geometry'
import { loadMapLibre, webGlAvailable, type MapLibre } from './maplibre'
import { useMapSourcesStore } from './mapSourcesStore'
import MapSourceSwitcher from './MapSourceSwitcher.vue'
import { safeAttribution, styleOf, tileSource } from './mapStyle'
import { offlineRequests } from './offlineTiles'
import type { LatLon, MapArea, MapLine, MapMarker } from './types'

export interface MapPadding {
  top?: number
  right?: number
  bottom?: number
  left?: number
}

const props = withDefaults(
  defineProps<{
    markers?: readonly MapMarker[]
    lines?: readonly MapLine[]
    areas?: readonly MapArea[]
    /** What the map shows first; every pin and line when left out. */
    start?: readonly LatLon[]
    /** The id of the highlighted pin, line or area. */
    selected?: string | null
    /** The part of the map something else covers, such as a phone's sheet. */
    padding?: MapPadding
    /** Who computed the drawn routes, added to the map's own attribution. */
    credit?: string
    /** Whether clicking the map picks a point; it then shows a crosshair. */
    picking?: boolean
    /** A picture of the map: nothing to move, zoom or click but its credit. */
    still?: boolean
  }>(),
  {
    markers: () => [],
    lines: () => [],
    areas: () => [],
    start: () => [],
    selected: null,
    padding: () => ({}),
    credit: '',
    picking: false,
    still: false,
  },
)
const emit = defineEmits<{
  /** A pin, line or area was clicked. */
  select: [id: string]
  /** The empty map was clicked. */
  pick: [point: LatLon]
  /** A draggable pin was dropped. */
  move: [id: string, point: LatLon]
  /** The view came to rest around this point. */
  rest: [centre: LatLon, zoom: number]
}>()

const { t } = useI18n()
const layout = useLayoutStore()
const sources = useMapSourcesStore()
const container = useTemplateRef<HTMLElement>('container')
const map = shallowRef<MapLibre.Map | null>(null)
const problem = ref<'webgl' | 'load' | 'style' | null>(null)

const LINES = 'app-lines'
const AREAS = 'app-areas'
const EMPTY = { type: 'FeatureCollection' as const, features: [] }

let library: typeof MapLibre | null = null
let attribution: MapLibre.AttributionControl | null = null
let styleReady = false
let disposed = false
let resizeObserver: ResizeObserver | null = null
const pins = new Map<string, { marker: MapLibre.Marker; signature: string }>()

function cssColor(name: string, fallback: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback
}

const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false

function lineData() {
  return {
    ...EMPTY,
    features: props.lines
      .filter((line) => line.points.length > 1)
      .map((line) => ({
        type: 'Feature' as const,
        properties: { id: line.id, dashed: line.dashed, tone: line.tone ?? '', selected: line.id === props.selected },
        geometry: { type: 'LineString' as const, coordinates: line.points },
      })),
  }
}

function areaData() {
  return {
    ...EMPTY,
    features: props.areas
      .filter((area) => area.corners.length > 2)
      .map((area) => ({
        type: 'Feature' as const,
        properties: { id: area.id, selected: area.id === props.selected },
        geometry: { type: 'Polygon' as const, coordinates: [[...area.corners, area.corners[0]!]] },
      })),
  }
}

/** Adds the overlays and the app's own layers to a freshly loaded style. */
function dress() {
  const m = map.value
  if (!m) return
  for (const overlay of sources.activeOverlays) {
    if (overlay.kind === 'style') continue
    const id = `overlay-${overlay.id}`
    m.addSource(id, tileSource(overlay, layout.isDarkMode))
    m.addLayer({ id, type: 'raster', source: id })
  }
  const colour = cssColor('--p-primary-500', '#17705f')
  const lineColour: MapLibre.ExpressionSpecification = ['match', ['get', 'tone'], 'visit', cssColor('--line-visit', '#7c3aed'), colour]
  const casing = layout.isDarkMode ? '#10201c' : '#ffffff'
  const emphasis = (normal: number, strong: number): MapLibre.ExpressionSpecification => [
    'case',
    ['get', 'selected'],
    strong,
    normal,
  ]
  m.addSource(AREAS, { type: 'geojson', data: areaData() })
  m.addLayer({
    id: `${AREAS}-fill`,
    type: 'fill',
    source: AREAS,
    paint: { 'fill-color': colour, 'fill-opacity': emphasis(0.15, 0.3) },
  })
  m.addLayer({
    id: `${AREAS}-edge`,
    type: 'line',
    source: AREAS,
    paint: { 'line-color': colour, 'line-width': emphasis(1.5, 3) },
  })
  m.addSource(LINES, { type: 'geojson', data: lineData() })
  const rounded = { 'line-cap': 'round', 'line-join': 'round' } as const
  m.addLayer({
    id: `${LINES}-casing`,
    type: 'line',
    source: LINES,
    layout: rounded,
    paint: { 'line-color': casing, 'line-width': emphasis(7, 10), 'line-opacity': 0.8 },
  })
  m.addLayer({
    id: `${LINES}-solid`,
    type: 'line',
    source: LINES,
    filter: ['!', ['get', 'dashed']],
    layout: rounded,
    paint: { 'line-color': lineColour, 'line-width': emphasis(4, 6) },
  })
  m.addLayer({
    id: `${LINES}-dashed`,
    type: 'line',
    source: LINES,
    filter: ['get', 'dashed'],
    paint: { 'line-color': lineColour, 'line-width': emphasis(3, 5), 'line-dasharray': [2, 2] },
  })
}

function applyStyle() {
  const m = map.value
  if (!m || !sources.base) return
  styleReady = false
  problem.value = null
  m.setStyle(styleOf(sources.base, layout.isDarkMode) as string | MapLibre.StyleSpecification, {
    diff: false,
  })
  applyAttribution()
}

/** The credits stay open: hiding them is not allowed by any map's terms. */
function applyAttribution() {
  const m = map.value
  if (!m || !library) return
  if (attribution) m.removeControl(attribution)
  const custom = [
    // Tiles carry their credit in the style built for them, and a style
    // document gets the one of its record.
    ...(sources.base?.kind === 'style' && sources.base.attribution ? [safeAttribution(sources.base.attribution)] : []),
    ...(props.credit ? [safeAttribution(props.credit)] : []),
  ]
  attribution = new library.AttributionControl({ compact: false, customAttribution: custom })
  m.addControl(attribution, 'bottom-right')
}

function pinElement(marker: MapMarker): HTMLElement {
  const button = document.createElement(props.still ? 'span' : 'button')
  if (button instanceof HTMLButtonElement) button.type = 'button'
  button.className = `map-pin map-pin--${marker.tone}`
  button.setAttribute('aria-label', marker.label)
  button.title = marker.label
  const inside = document.createElement('span')
  if (marker.icon) inside.className = `mdi ${marker.icon}`
  else inside.textContent = marker.text ?? ''
  inside.setAttribute('aria-hidden', 'true')
  button.append(inside)
  button.addEventListener('click', (event) => {
    event.stopPropagation()
    emit('select', marker.id)
  })
  return button
}

function drawPins() {
  const m = map.value
  if (!m || !library) return
  const wanted = new Map(props.markers.map((marker) => [marker.id, marker]))
  for (const [id, pin] of pins) {
    if (!wanted.has(id)) {
      pin.marker.remove()
      pins.delete(id)
    }
  }
  for (const marker of wanted.values()) {
    // A pin is only rebuilt when its look changes; a new place just moves it.
    const signature = [marker.label, marker.tone, marker.text, marker.icon, marker.draggable].join('|')
    let pin = pins.get(marker.id)
    if (pin && pin.signature !== signature) {
      pin.marker.remove()
      pin = undefined
    }
    if (!pin) {
      const instance = new library.Marker({
        element: pinElement(marker),
        draggable: marker.draggable ?? false,
      })
      instance.on('dragend', () => {
        const { lat, lng } = instance.getLngLat()
        emit('move', marker.id, { lat, lon: wrapLon(lng) })
      })
      pin = { marker: instance.setLngLat([marker.lon, marker.lat]).addTo(m), signature }
      pins.set(marker.id, pin)
    } else {
      pin.marker.setLngLat([marker.lon, marker.lat])
    }
    pin.marker.getElement().classList.toggle('selected', marker.id === props.selected)
  }
}

function redraw() {
  const m = map.value
  if (!m || !styleReady) return
  void m.getSource<MapLibre.GeoJSONSource>(LINES)?.setData(lineData())
  void m.getSource<MapLibre.GeoJSONSource>(AREAS)?.setData(areaData())
}

function clicked(event: MapLibre.MapMouseEvent) {
  const m = map.value
  if (!m) return
  const { x, y } = event.point
  const layers = [`${LINES}-casing`, `${AREAS}-fill`].filter((id) => styleReady && m.getLayer(id))
  const hit =
    !props.picking && layers.length
      ? m.queryRenderedFeatures([[x - 6, y - 6], [x + 6, y + 6]], { layers })[0]
      : undefined
  if (hit) emit('select', String(hit.properties.id))
  else emit('pick', { lat: event.lngLat.lat, lon: wrapLon(event.lngLat.lng) })
}

function paddingBox() {
  return { top: 48, right: 48, bottom: 48, left: 48, ...props.padding }
}

/** Shows all of these points at once. */
function fit(points: readonly LatLon[], animate = true) {
  const box = boundsOf(points)
  if (!box || !map.value) return
  map.value.fitBounds(box, {
    padding: paddingBox(),
    maxZoom: 13,
    animate: animate && !reducedMotion(),
  })
}

/** Brings one point into view, closer when the map is far out. */
function show(point: LatLon, zoom = 11) {
  const m = map.value
  if (!m) return
  const { top = 0, right = 0, bottom = 0, left = 0 } = props.padding
  m.easeTo({
    center: [point.lon, point.lat],
    zoom: Math.max(m.getZoom(), zoom),
    padding: { top, right, bottom, left },
    animate: !reducedMotion(),
  })
}

/** What is visible, as west, south, east and north; null before the map stands. */
function visibleBounds(): [number, number, number, number] | null {
  const bounds = map.value?.getBounds()
  return bounds ? [bounds.getWest(), bounds.getSouth(), bounds.getEast(), bounds.getNorth()] : null
}

defineExpose({ fit, show, visibleBounds })

function texts(): Record<string, string> {
  return {
    'NavigationControl.ZoomIn': t('map.zoomIn'),
    'NavigationControl.ZoomOut': t('map.zoomOut'),
    'GeolocateControl.FindMyLocation': t('map.locate'),
    'GeolocateControl.LocationNotAvailable': t('map.noLocation'),
    'AttributionControl.ToggleAttribution': t('map.credits'),
    'Map.Title': t('map.title'),
    'Marker.Title': t('map.pin'),
  }
}

onMounted(async () => {
  if (!webGlAvailable()) {
    problem.value = 'webgl'
    return
  }
  try {
    const [loaded] = await Promise.all([loadMapLibre(), sources.loaded ? undefined : sources.load()])
    library = loaded
  } catch {
    problem.value = 'load'
    return
  }
  const transformRequest = await offlineRequests()
  if (disposed || !container.value) return
  const box =
    boundsOf(props.start) ??
    boundsOf([
      ...props.markers,
      ...props.lines.flatMap((line) => line.points.map(([lon = 0, lat = 0]) => ({ lat, lon }))),
    ])
  const m = new library.Map({
    container: container.value,
    // Europe, until there is something to show.
    ...(box
      ? { bounds: box, fitBoundsOptions: { padding: paddingBox(), maxZoom: 13 } }
      : { center: [10, 50] as [number, number], zoom: 3.5 }),
    attributionControl: false,
    interactive: !props.still,
    dragRotate: false,
    pitchWithRotate: false,
    locale: texts(),
    ...(transformRequest && { transformRequest }),
  })
  m.touchZoomRotate.disableRotation()
  if (!props.still) {
    m.addControl(new library.NavigationControl({ showCompass: false }), 'top-right')
    m.addControl(
      new library.GeolocateControl({
        positionOptions: { enableHighAccuracy: true },
        trackUserLocation: true,
      }),
      'top-right',
    )
  }
  m.on('style.load', () => {
    styleReady = true
    dress()
  })
  m.on('error', () => {
    // Single missing tiles are normal; a style that never arrives is not.
    if (!styleReady) problem.value = 'style'
  })
  m.on('click', clicked)
  m.on('moveend', () => {
    const centre = m.getCenter()
    emit('rest', { lat: centre.lat, lon: wrapLon(centre.lng) }, m.getZoom())
  })
  map.value = m
  if (sources.base) applyStyle()
  else problem.value = 'style'
  drawPins()
  // The panel beside the map resizes it without resizing the window.
  resizeObserver = new ResizeObserver(() => m.resize())
  resizeObserver.observe(container.value)
})

onBeforeUnmount(() => {
  disposed = true
  resizeObserver?.disconnect()
  pins.clear()
  map.value?.remove()
  map.value = null
})

watch(
  () => [sources.base?.id, sources.activeOverlays.map((s) => s.id).join(), layout.isDarkMode],
  applyStyle,
)
watch(() => props.credit, applyAttribution)
watch(
  () => [props.markers, props.selected],
  () => drawPins(),
)
watch(
  () => [props.lines, props.areas, props.selected],
  () => redraw(),
)
</script>

<template>
  <div class="trip-map" :class="{ picking }" :style="{ '--covered-bottom': `${padding.bottom ?? 0}px` }" role="region" :aria-label="t('map.title')">
    <div ref="container" class="map-canvas" />
    <slot v-if="problem && still" name="fallback" />
    <div v-else-if="problem" class="map-problem" role="status">
      <span class="mdi mdi-map-marker-alert-outline" aria-hidden="true" />
      <p>{{ t(`map.problem.${problem}`) }}</p>
    </div>
    <MapSourceSwitcher v-if="!still && problem !== 'webgl'" class="map-switcher" />
    <slot />
  </div>
</template>

<style scoped lang="scss">
.trip-map {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
  background: var(--p-surface-100);
}

.p-dark .trip-map {
  background: var(--p-surface-900);
}

.map-canvas {
  position: absolute;
  inset: 0;
}

.picking :deep(.maplibregl-canvas-container) {
  cursor: crosshair;
}

// The credit stays above whatever covers the lower edge of the map.
.trip-map :deep(.maplibregl-ctrl-bottom-right) {
  bottom: var(--covered-bottom);
}

.map-switcher {
  position: absolute;
  top: 166px;
  right: 10px;
  z-index: 2;
}

.map-problem {
  position: absolute;
  inset: auto var(--space-4) 50%;
  z-index: 1;
  max-width: 28rem;
  margin: 0 auto;
  padding: var(--space-4);
  text-align: center;
  background: var(--p-content-background);
  border: 1px solid var(--p-content-border-color);
  border-radius: var(--p-content-border-radius);
  box-shadow: var(--shadow-lg);
}

// Pins are made by hand and handed to MapLibre, so scoped styles reach them
// only through :deep.
.trip-map :deep(.map-pin) {
  display: grid;
  place-items: center;
  width: 2rem;
  height: 2rem;
  padding: 0;
  color: var(--on-accent);
  font-family: var(--font-body);
  font-size: var(--font-size-md);
  font-weight: 800;
  background: var(--p-primary-500);
  border: 2px solid var(--paper);
  border-radius: 50%;
  box-shadow: var(--shadow-pin);
  cursor: pointer;

  &:focus-visible {
    outline: 3px solid var(--p-text-color);
    outline-offset: 2px;
  }

  &.selected {
    z-index: 3;
    width: 2.6rem;
    height: 2.6rem;
  }
}

.trip-map :deep(.map-pin--item) {
  width: 1.8rem;
  height: 1.8rem;
  color: var(--on-paper);
  background: var(--paper);
  border-color: var(--p-primary-500);
}

.trip-map :deep(.map-pin--found) {
  background: var(--pin-found);
}

.trip-map :deep(.map-pin--muted) {
  width: 1.2rem;
  height: 1.2rem;
  background: var(--pin-muted);
}

.trip-map :deep(.maplibregl-ctrl-attrib) {
  font-size: var(--font-size-xs);
  color: var(--on-paper);

  a {
    color: var(--on-paper);
  }
}

@media print {
  .map-switcher,
  .trip-map :deep(.maplibregl-ctrl-top-right) {
    display: none;
  }
}
</style>
