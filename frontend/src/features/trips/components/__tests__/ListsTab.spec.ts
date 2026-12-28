import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import OpenVue from 'openvue/config'
import ConfirmationService from 'openvue/confirmationservice'
import ToastService from 'openvue/toastservice'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { i18n } from '@/core/i18n'
import { trip } from '@/features/trips/__tests__/tripFixtures'
import { getTrip, updateList } from '@/features/trips/api/trips'
import ListsTab from '@/features/trips/components/ListsTab.vue'
import { useTripStore } from '@/features/trips/tripStore'
import type { TripList } from '@/features/trips/types'

vi.mock('@/features/trips/api/trips')

const list = { id: 'list', title: 'Packing', kind: 'packing', entries: [] } as unknown as TripList
const opened = trip({ lists: [list] })

describe('renaming a list', () => {
  let wrapper: VueWrapper
  const pencil = () => wrapper.get('[aria-label="Rename"]')

  beforeEach(async () => {
    setActivePinia(createPinia())
    vi.mocked(getTrip).mockResolvedValue(opened)
    vi.mocked(updateList).mockReset().mockResolvedValue(trip({ version: 2, lists: [list] }))
    await useTripStore().open('trip')
    wrapper = mount(ListsTab, {
      props: { lists: [list], editable: true },
      attachTo: document.body,
      global: { plugins: [i18n, OpenVue, ToastService, ConfirmationService] },
    })
    await pencil().trigger('click')
  })
  afterEach(() => wrapper.unmount())

  const field = () => wrapper.get<HTMLInputElement>('header input')

  it('saves once with Enter, although the field loses the focus too', async () => {
    const input = field()
    await input.setValue('Beach')
    await input.trigger('keydown', { key: 'Enter' })
    await input.trigger('blur')
    await flushPromises()
    expect(updateList).toHaveBeenCalledOnce()
    expect(document.activeElement).toBe(pencil().element)
  })

  it('saves nothing after Escape', async () => {
    const input = field()
    await input.setValue('Beach')
    await input.trigger('keydown', { key: 'Escape' })
    await input.trigger('blur')
    await flushPromises()
    expect(updateList).not.toHaveBeenCalled()
  })
})
