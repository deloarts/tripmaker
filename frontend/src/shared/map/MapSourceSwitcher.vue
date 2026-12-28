<script setup lang="ts">
/** The button that opens the choice of map types and overlays. */
import { computed, useId, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import type { PopoverMethods } from 'openvue/popover'

import { useMapSourcesStore } from './mapSourcesStore'

const { t } = useI18n()
const sources = useMapSourcesStore()
const popover = useTemplateRef<PopoverMethods>('popover')
const id = useId()

const overlays = computed({
  get: () => sources.overlayIds,
  set: (ids) => sources.setOverlays(ids),
})
// One map and nothing to lay over it leaves no choice.
const hasChoice = computed(() => sources.bases.length > 1 || sources.overlays.length > 0)
</script>

<template>
  <div v-if="hasChoice">
    <button
      v-tooltip.left="t('map.types')"
      type="button"
      class="switcher-button"
      :aria-label="t('map.types')"
      aria-haspopup="dialog"
      @click="popover?.toggle($event)"
    >
      <span class="mdi mdi-layers-outline" aria-hidden="true" />
    </button>
    <Popover ref="popover" :aria-label="t('map.types')">
      <div class="switcher">
        <div role="radiogroup" :aria-labelledby="`${id}-base`" class="switcher-group">
          <span :id="`${id}-base`" class="field-label">{{ t('map.base') }}</span>
          <div v-for="source in sources.bases" :key="source.id" class="switcher-row">
            <RadioButton
              :model-value="sources.base?.id"
              :input-id="`${id}-${source.id}`"
              :name="`${id}-map`"
              :value="source.id"
              @update:model-value="sources.choose(source.id)"
            />
            <label :for="`${id}-${source.id}`">{{ source.name }}</label>
          </div>
        </div>
        <div v-if="sources.overlays.length" role="group" :aria-labelledby="`${id}-over`" class="switcher-group">
          <span :id="`${id}-over`" class="field-label">{{ t('map.overlays') }}</span>
          <div v-for="source in sources.overlays" :key="source.id" class="switcher-row">
            <Checkbox v-model="overlays" :input-id="`${id}-${source.id}`" :value="source.id" />
            <label :for="`${id}-${source.id}`">{{ source.name }}</label>
          </div>
        </div>
      </div>
    </Popover>
  </div>
</template>

<style scoped lang="scss">
.switcher-button {
  display: grid;
  place-items: center;
  width: 29px;
  height: 29px;
  color: var(--on-paper);
  background: var(--paper);
  border: 0;
  border-radius: 4px;
  box-shadow: var(--shadow-sm);
  cursor: pointer;

  &:focus-visible {
    outline: 2px solid var(--p-focus-ring-color);
    outline-offset: 2px;
  }
}

.switcher {
  display: grid;
  gap: var(--space-4);
  min-width: 11rem;
}

.switcher-group {
  display: grid;
  gap: var(--space-2);
}

.switcher-row {
  display: flex;
  align-items: center;
  gap: var(--space-2);
}
</style>
