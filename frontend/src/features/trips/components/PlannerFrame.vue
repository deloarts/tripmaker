<script setup lang="ts">
/**
 * The frame of a page with a map and a panel. From a tablet up the panel
 * stands beside the map and its edge can be dragged; on a phone it is a
 * sheet over the map with three heights, changed by dragging its handle or
 * with the handle's keys.
 */
import { computed, onBeforeUnmount, ref } from 'vue'
import { useI18n } from 'vue-i18n'

import { safeStorage } from '@/core/utils/safeStorage'
import { useWideScreen } from '@/shared/composables/useWideScreen'

const WIDTH_KEY = 'plannerPanelWidth'
const MIN_WIDTH = 300
const MAX_WIDTH = 720
/** The heights of the sheet as shares of the frame. */
const HEIGHTS = [0.25, 0.55, 0.94]

const { t } = useI18n()
const wide = useWideScreen()
const frame = ref<HTMLElement | null>(null)
const width = ref(Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, Number(safeStorage.get(WIDTH_KEY)) || 400)))
const step = ref(1)
const dragHeight = ref<number | null>(null)
let stopDrag: (() => void) | null = null

const share = computed(() => dragHeight.value ?? HEIGHTS[step.value]!)
const panelStyle = computed(() => (wide.value ? { width: `${width.value}px` } : { height: `${share.value * 100}%` }))

/** How much of the map the sheet covers, so the map centres in what is left. */
const covered = computed(() => {
  if (wide.value || !frame.value) return {}
  return { bottom: Math.round(Math.min(share.value, 0.55) * frame.value.clientHeight) + 16 }
})

function track(move: (event: PointerEvent) => void, done: () => void) {
  stopDrag?.()
  const up = () => {
    stopDrag?.()
    done()
  }
  window.addEventListener('pointermove', move)
  window.addEventListener('pointerup', up)
  window.addEventListener('pointercancel', up)
  stopDrag = () => {
    window.removeEventListener('pointermove', move)
    window.removeEventListener('pointerup', up)
    window.removeEventListener('pointercancel', up)
    stopDrag = null
  }
}

function setWidth(value: number) {
  width.value = Math.round(Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, value)))
}

function dragWidth() {
  const left = frame.value?.getBoundingClientRect().left ?? 0
  track(
    (event) => setWidth(event.clientX - left),
    () => safeStorage.set(WIDTH_KEY, String(width.value)),
  )
}

function dragSheet(start: PointerEvent) {
  const box = frame.value?.getBoundingClientRect()
  if (!box) return
  const from = step.value
  let moved = false
  track(
    (event) => {
      moved ||= Math.abs(event.clientY - start.clientY) > 4
      if (moved) dragHeight.value = Math.min(0.94, Math.max(0.12, (box.bottom - event.clientY) / box.height))
    },
    () => {
      const height = dragHeight.value
      dragHeight.value = null
      if (height === null) step.value = (from + 1) % HEIGHTS.length
      else step.value = HEIGHTS.reduce((best, h, i) => (Math.abs(h - height) < Math.abs(HEIGHTS[best]! - height) ? i : best), 0)
    },
  )
}

const resize = (by: number) => (step.value = Math.min(HEIGHTS.length - 1, Math.max(0, step.value + by)))

function widthKey(event: KeyboardEvent) {
  const by = { ArrowLeft: -20, ArrowRight: 20 }[event.key]
  if (!by) return
  event.preventDefault()
  setWidth(width.value + by)
  safeStorage.set(WIDTH_KEY, String(width.value))
}

/** Gives the map room, or makes sure the panel can be read. */
function show(what: 'map' | 'panel') {
  if (what === 'map') step.value = 0
  else if (step.value === 0) step.value = 1
}

defineExpose({ show, covered })
onBeforeUnmount(() => stopDrag?.())
</script>

<template>
  <div ref="frame" class="planner-frame" :class="{ 'side-by-side': wide, dragging: dragHeight !== null }">
    <section class="panel" :style="panelStyle">
      <button
        v-if="!wide"
        type="button"
        class="sheet-handle"
        :aria-label="step === HEIGHTS.length - 1 ? t('trips.sheet.smaller') : t('trips.sheet.bigger')"
        @pointerdown="dragSheet"
        @keydown.up.prevent="resize(1)"
        @keydown.down.prevent="resize(-1)"
        @keydown.enter.prevent="step = (step + 1) % HEIGHTS.length"
      />
      <slot name="panel" />
    </section>
    <!-- A focusable separator is a control: its keys change the width as well. -->
    <!-- eslint-disable-next-line vuejs-accessibility/no-static-element-interactions -->
    <div
      v-if="wide"
      class="splitter"
      role="separator"
      tabindex="0"
      aria-orientation="vertical"
      :aria-label="t('trips.sheet.resize')"
      :aria-valuenow="width"
      :aria-valuemin="MIN_WIDTH"
      :aria-valuemax="MAX_WIDTH"
      @pointerdown.prevent="dragWidth"
      @keydown="widthKey"
    />
    <div class="map-side">
      <slot name="map" :covered="covered" />
    </div>
  </div>
</template>

<style scoped lang="scss">
.planner-frame {
  position: relative;
  height: 100%;
}

.map-side {
  position: absolute;
  inset: 0;
}

.panel {
  position: absolute;
  inset: auto 0 0;
  z-index: 3;
  display: flex;
  flex-direction: column;
  min-height: 0;
  background: var(--p-content-background);
  border-radius: 1rem 1rem 0 0;
  box-shadow: var(--shadow-sheet);
  transition: height 0.2s ease;
}

.dragging .panel {
  transition: none;
}

.sheet-handle {
  flex: none;
  width: 100%;
  height: 1.75rem;
  background: none;
  border: 0;
  cursor: grab;
  touch-action: none;

  &::before {
    display: block;
    width: 3rem;
    height: 0.3rem;
    margin: 0 auto;
    background: var(--p-content-border-color);
    border-radius: 1rem;
    content: '';
  }

  &:focus-visible {
    outline: 2px solid var(--p-focus-ring-color);
    outline-offset: -2px;
  }
}

// Not called `wide`: the shell around the page has a class of that name.
.side-by-side {
  display: flex;

  .panel {
    position: static;
    flex: none;
    height: 100%;
    border-radius: 0;
    box-shadow: none;
    transition: none;
  }

  .map-side {
    position: relative;
    flex: 1;
    min-width: 0;
  }
}

.splitter {
  flex: none;
  width: 6px;
  background: var(--p-content-border-color);
  cursor: col-resize;
  touch-action: none;

  &:hover,
  &:focus-visible {
    background: var(--p-primary-500);
    outline: none;
  }
}

@media (prefers-reduced-motion: reduce) {
  .panel {
    transition: none;
  }
}
</style>
