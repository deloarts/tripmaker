<script setup lang="ts">
/**
 * Shows an image or a PDF inside the app. The content comes as a blob, since
 * the API's own answers refuse to be framed and a copy kept on the device has
 * no address. Some phones show no PDF inside a page, so it can always be
 * opened in a tab of its own or saved.
 */
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'

import { downloadBlob } from '@/shared/composables/fileTransfer'

const props = defineProps<{
  name: string
  contentType: string
  /** Null when the file cannot be had, such as without a connection. */
  load: () => Promise<Blob | null>
}>()
const visible = defineModel<boolean>('visible', { required: true })

const { t } = useI18n()
const blob = ref<Blob | null>(null)
const url = ref('')
const failed = ref(false)
const isImage = computed(() => props.contentType.startsWith('image/'))

function release() {
  if (url.value) URL.revokeObjectURL(url.value)
  url.value = ''
  blob.value = null
}

watch(
  () => [visible.value, props.load] as const,
  async ([open, load]) => {
    release()
    failed.value = false
    if (!open) return
    const content = await load().catch(() => null)
    // Closed or another file by now.
    if (!visible.value || load !== props.load) return
    if (!content) {
      failed.value = true
      return
    }
    blob.value = new Blob([content], { type: props.contentType })
    url.value = URL.createObjectURL(blob.value)
  },
  { immediate: true },
)
onBeforeUnmount(release)

function download() {
  if (blob.value) downloadBlob(blob.value, props.name)
}
</script>

<template>
  <Dialog v-model:visible="visible" modal maximizable :header="name" class="file-preview-dialog">
    <div class="file-preview">
      <p v-if="failed" role="alert">{{ t('common.filePreview.failed') }}</p>
      <p v-else-if="!url" role="status">{{ t('common.loading') }}</p>
      <img v-else-if="isImage" :src="url" :alt="name" />
      <iframe v-else :src="url" :title="name" />
    </div>
    <template v-if="url" #footer>
      <Button as="a" :href="url" target="_blank" rel="noopener" text icon="mdi mdi-open-in-new" :label="t('common.filePreview.newTab')" />
      <Button outlined icon="mdi mdi-download" :label="t('common.filePreview.download')" @click="download" />
    </template>
  </Dialog>
</template>

<style lang="scss">
/* The dialog is moved to the end of the page, where scoped styles do not reach. */
.file-preview-dialog:not(.p-dialog-maximized) {
  width: min(75rem, 96vw);
  height: 92vh;
}

.file-preview-dialog .p-dialog-content {
  display: flex;
  flex: 1;
  min-height: 0;
}
</style>

<style scoped lang="scss">
.file-preview {
  display: grid;
  flex: 1;
  min-width: 0;
  min-height: 0;
  place-items: center;

  img {
    width: 100%;
    height: 100%;
    min-height: 0;
    object-fit: contain;
  }

  iframe {
    width: 100%;
    height: 100%;
    border: 0;
  }
}
</style>
