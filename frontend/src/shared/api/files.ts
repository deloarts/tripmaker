/**
 * Stored images. They load straight from the backend, through the same
 * origin as the API, so the session cookie authorises them.
 */
import type { Schemas } from '@/core/api/generated'
import { webApi } from '@/core/api/webRequest'

const API_ROOT = import.meta.env.VITE_API_URL ?? ''

export type ImageVariant = 'thumbnail' | 'original'

export function imageUrl(fileId: string, variant: ImageVariant = 'thumbnail'): string {
  return `${API_ROOT}/api/v1/web/files/${encodeURIComponent(fileId)}/content?variant=${variant}`
}

/** The content of a file, to show it inside the app. */
export function fetchFile(file_id: string): Promise<Blob> {
  return webApi.get('/files/{file_id}/content', {
    path: { file_id },
    config: { responseType: 'blob' },
  }) as unknown as Promise<Blob>
}

/** Uploads an image; the backend re-encodes it to WebP and strips its metadata. */
export function uploadImage(file: File): Promise<Schemas['StoredFileResponse']> {
  const body = new FormData()
  body.append('file', file)
  return webApi.post('/files', { body })
}
