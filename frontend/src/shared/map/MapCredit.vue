<script setup lang="ts">
/** Names the services behind search results. The credit may hold links, and only those are kept as markup. */
import { computed } from 'vue'

import { safeAttribution } from './mapStyle'

const props = defineProps<{ credit: string }>()
const html = computed(() => safeAttribution(props.credit))
</script>

<template>
  <!-- eslint-disable-next-line vue/no-v-html -- safeAttribution keeps text and web links only -->
  <small v-if="html" class="map-credit text-muted" v-html="html" />
</template>

<style scoped lang="scss">
.map-credit {
  display: block;
  padding: var(--space-2) var(--space-3);
}
</style>
