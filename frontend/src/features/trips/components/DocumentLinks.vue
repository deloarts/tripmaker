<script setup lang="ts">
/** The documents of an item, which open in a dialog. Without a connection the copy on the device opens, if there is one. */
import { shallowRef } from 'vue'

import { offlineTrips } from '@/features/trips/offlineTrips'
import type { Document } from '@/features/trips/types'
import { fetchFile } from '@/shared/api/files'
import FilePreviewDialog from '@/shared/components/FilePreviewDialog.vue'

defineProps<{ documents: readonly Document[] }>()

const shown = shallowRef<{ file: Document; load: () => Promise<Blob | null> } | null>(null)

function open(file: Document) {
  shown.value = {
    file,
    load: () => (navigator.onLine ? fetchFile(file.id) : offlineTrips.document(file.id)),
  }
}
</script>

<template>
  <div>
    <ul class="document-links">
      <li v-for="d in documents" :key="d.id">
        <button type="button" @click.stop="open(d)">
          <span class="mdi" :class="d.content_type === 'application/pdf' ? 'mdi-file-pdf-box' : 'mdi-image-outline'" aria-hidden="true" />
          {{ d.file_name }}
        </button>
      </li>
    </ul>
    <FilePreviewDialog v-if="shown" :visible="true" :name="shown.file.file_name" :content-type="shown.file.content_type" :load="shown.load" @update:visible="shown = null" />
  </div>
</template>

<style scoped lang="scss">
.document-links {
  display: grid;
  gap: var(--space-1);
  padding: 0;
  overflow-wrap: anywhere;
  list-style: none;

  button {
    padding: 0;
    color: var(--p-primary-color);
    font: inherit;
    text-align: start;
    background: none;
    border: 0;
    cursor: pointer;

    &:hover {
      text-decoration: underline;
    }

    &:focus-visible {
      outline: 2px solid var(--p-focus-ring-color);
      outline-offset: 2px;
    }
  }
}
</style>
