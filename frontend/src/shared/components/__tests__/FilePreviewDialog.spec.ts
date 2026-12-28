import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { i18n } from '@/core/i18n'
import FilePreviewDialog from '@/shared/components/FilePreviewDialog.vue'

const DialogStub = { props: ['visible', 'header'], template: '<div v-if="visible"><slot /><slot name="footer" /></div>' }

function preview(contentType: string, load: () => Promise<Blob | null>) {
  return mount(FilePreviewDialog, {
    props: { visible: true, name: 'Ticket', contentType, load },
    global: { plugins: [i18n], stubs: { Dialog: DialogStub } },
  })
}

describe('FilePreviewDialog', () => {
  const revoke = vi.fn<(url: string) => void>()

  beforeEach(() => {
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: () => 'blob:one', revokeObjectURL: revoke }))
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    revoke.mockClear()
  })

  it('shows an image as an image and a PDF in a frame', async () => {
    const content = () => Promise.resolve(new Blob(['x']))
    const image = preview('image/webp', content)
    const pdf = preview('application/pdf', content)
    await flushPromises()
    expect(image.find('img').attributes('src')).toBe('blob:one')
    expect(pdf.find('iframe').attributes('src')).toBe('blob:one')
  })

  it('says so when the file cannot be had', async () => {
    for (const load of [() => Promise.resolve(null), () => Promise.reject(new Error('offline'))]) {
      const wrapper = preview('image/webp', load)
      await flushPromises()
      expect(wrapper.find('[role="alert"]').exists()).toBe(true)
      expect(wrapper.find('img').exists()).toBe(false)
    }
  })

  it('gives the memory back when it closes', async () => {
    const wrapper = preview('image/webp', () => Promise.resolve(new Blob(['x'])))
    await flushPromises()
    await wrapper.setProps({ visible: false })
    expect(revoke).toHaveBeenCalledWith('blob:one')
  })
})
