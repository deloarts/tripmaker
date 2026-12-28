<script setup lang="ts">
/**
 * Shows text written in the Markdown subset of `markdown.ts`. The renderer
 * escapes every HTML tag, so v-html only ever receives markup it produced
 * itself from the subset.
 */
import { computed } from 'vue'

import { renderMarkdown } from '@/shared/components/richText/markdown'

const props = defineProps<{ text: string | null | undefined }>()
const html = computed(() => renderMarkdown(props.text))
</script>

<template>
  <!-- v-html: renderMarkdown escapes all HTML (markdown.ts). -->
  <!-- eslint-disable-next-line vue/no-v-html -->
  <div class="rich-text" v-html="html" />
</template>

<style scoped lang="scss">
.rich-text {
  overflow-wrap: anywhere;

  :deep(p) {
    margin: 0 0 0.6em;
  }

  :deep(ul),
  :deep(ol) {
    margin: 0 0 0.6em;
    padding-left: 1.4em;
  }

  :deep(li) {
    margin-bottom: 0.2em;
  }

  > :deep(:last-child) {
    margin-bottom: 0;
  }
}
</style>
