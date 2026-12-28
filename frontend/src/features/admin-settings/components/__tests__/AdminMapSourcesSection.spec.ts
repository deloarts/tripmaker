import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import OpenVue from 'openvue/config'
import ConfirmationService from 'openvue/confirmationservice'
import ToastService from 'openvue/toastservice'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { i18n } from '@/core/i18n'
import { useCurrentUserStore } from '@/core/stores/currentUserStore'
import * as api from '@/features/admin-settings/api/maps'
import AdminMapSourcesSection from '@/features/admin-settings/components/AdminMapSourcesSection.vue'

vi.mock('@/features/admin-settings/api/maps')

const source = (id: string) => ({
  id,
  name: id,
  kind: 'raster',
  role: 'overlay',
  url: `https://${id}.example.com/{z}/{x}/{y}.png`,
  url_dark: '',
  attribution: '',
  max_zoom: 19,
  tile_size: 256,
  api_key: '',
  allows_offline: false,
  enabled: true,
})

async function open(permissions: string[]) {
  useCurrentUserStore().user = { effective_permissions: permissions } as never
  vi.mocked(api.listMapSources).mockResolvedValue([source('a'), source('b')] as never)
  const wrapper = mount(AdminMapSourcesSection, {
    attachTo: document.body,
    global: {
      plugins: [i18n, OpenVue, ToastService, ConfirmationService],
      directives: { tooltip: () => undefined },
    },
  })
  await flushPromises()
  return wrapper
}

describe('AdminMapSourcesSection', () => {
  beforeEach(() => setActivePinia(createPinia()))
  afterEach(() => {
    document.body.innerHTML = ''
  })

  it('moves a map type and shows the new order', async () => {
    const wrapper = await open(['read:settings', 'write:settings'])
    await wrapper.get('[aria-label="Move b up"]').trigger('click')
    expect(api.orderMapSources).toHaveBeenCalledWith(['b', 'a'])
  })

  it('sends the edited map type without its id', async () => {
    const wrapper = await open(['read:settings', 'write:settings'])
    await wrapper.get('[aria-label="Edit a"]').trigger('click')
    await flushPromises()
    const name = document.querySelector<HTMLInputElement>('#source-name')!
    name.value = 'Trails'
    name.dispatchEvent(new Event('input'))
    document.querySelector('form.source-form')!.dispatchEvent(new Event('submit', { cancelable: true }))
    await flushPromises()
    const { id: _, ...body } = source('a')
    expect(api.updateMapSource).toHaveBeenCalledWith('a', { ...body, name: 'Trails' })
  })

  it('only shows the list to somebody who may not change settings', async () => {
    const wrapper = await open(['read:settings'])
    expect(wrapper.text()).toContain('https://a.example.com')
    expect(wrapper.findAll('button')).toHaveLength(0)
  })
})
