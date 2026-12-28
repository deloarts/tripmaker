import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import OpenVue from 'openvue/config'
import ConfirmationService from 'openvue/confirmationservice'
import ToastService from 'openvue/toastservice'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { i18n } from '@/core/i18n'
import { getStores } from '@/features/admin-settings/api/system'
import StorageSwitchSection from '@/features/admin-settings/components/StorageSwitchSection.vue'

vi.mock('@/features/admin-settings/api/system')

const running = {
  active: 's3',
  stores: [],
  connection: { local_dir: '/data', endpoint_url: null },
  move: { kind: 'move', target: 's3', status: 'running', moved: 1, remaining: 9, started_at: '2026-12-28T10:00:00Z', failures: [] },
}

describe('StorageSwitchSection', () => {
  afterEach(() => vi.useRealTimers())

  it('stops asking for the progress when it is left while an answer is on its way', async () => {
    vi.useFakeTimers()
    setActivePinia(createPinia())
    let answer!: (status: unknown) => void
    vi.mocked(getStores).mockReturnValueOnce(new Promise((resolve) => (answer = resolve as never)))
    const wrapper = mount(StorageSwitchSection, {
      global: { plugins: [i18n, OpenVue, ToastService, ConfirmationService], directives: { tooltip: {} } },
    })
    wrapper.unmount()
    answer(running)
    await flushPromises()
    await vi.advanceTimersByTimeAsync(60_000)
    expect(getStores).toHaveBeenCalledOnce()
  })
})
