import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import OpenVue from 'openvue/config'
import ToastService from 'openvue/toastservice'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, ref } from 'vue'

import { i18n } from '@/core/i18n'
import { item, stop, trip } from '@/features/trips/__tests__/tripFixtures'
import { addItem, getTrip } from '@/features/trips/api/trips'
import ItemDialog from '@/features/trips/components/ItemDialog.vue'
import { emptyItem } from '@/features/trips/requests'
import { useTripStore } from '@/features/trips/tripStore'
import type { ItemRequest, Trip } from '@/features/trips/types'
import { uploadImage } from '@/shared/api/files'
import { pickFiles } from '@/shared/composables/fileTransfer'

const opened = trip({
  distance_unit: 'mi',
  stops: [stop('Oslo', { nights: 2, arrives_on: '2027-06-01', departs_on: '2027-06-03' })],
})
vi.mock('@/features/trips/api/trips')
vi.mock('@/shared/api/files')
vi.mock('@/shared/composables/fileTransfer')

const form = ref<ItemRequest | null>(null)
let wrapper: VueWrapper
const saved = vi.fn<(id: string) => void>()

async function open(values: ItemRequest) {
  form.value = values
  const store = useTripStore()
  vi.mocked(getTrip).mockResolvedValue(opened)
  await store.open('trip')
  wrapper = mount(
    defineComponent({
      setup: () => () =>
        h(ItemDialog, {
          visible: true,
          form: form.value,
          'onUpdate:form': (v: ItemRequest | null) => (form.value = v),
          itemId: null,
          documents: [],
          onSaved: saved,
        }),
    }),
    { attachTo: document.body, global: { plugins: [i18n, OpenVue, ToastService] } },
  )
  await flushPromises()
}

const kind = async (label: string) => {
  const button = [...document.querySelectorAll<HTMLElement>('.kinds button')].find((b) => b.textContent.includes(label))
  button!.click()
  await flushPromises()
}

describe('ItemDialog', () => {
  beforeEach(() => setActivePinia(createPinia()))
  afterEach(() => wrapper.unmount())

  it('gives a stay the dates of its stop and a booking', async () => {
    await open(emptyItem('note', { stop_id: 'Oslo' }))
    await kind('Place to sleep')
    expect(form.value).toMatchObject({ kind: 'stay', start_date: '2027-06-01', end_date: '2027-06-03' })
    expect(form.value?.booking?.status).toBe('to_book')
  })

  it('drops what only the kind before had', async () => {
    await open(emptyItem('rental', { subtype: 'car', details: { company: 'X' }, end_place: { name: 'Bergen', lat: 1, lon: 1 } as never }))
    await kind('Food')
    expect(form.value).toMatchObject({ subtype: '', details: {}, end_place: null })
  })

  it('asks for the size of an area in the unit of the trip', async () => {
    await open(emptyItem('area', { details: { radius_m: 1609 } }))
    expect(document.querySelector('label[for="item-radius"]')?.textContent).toContain('mi')
    expect(document.querySelector<HTMLInputElement>('#item-radius')?.value).toBe('1')
  })

  it('saves the new item and names it to the page', async () => {
    vi.mocked(addItem).mockResolvedValue({ ...opened, version: 2, items: [item('new')] } as Trip)
    await open(emptyItem('note', { title: '  Call the ferry ' }))
    document.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }))
    await flushPromises()
    expect(addItem).toHaveBeenCalledWith('trip', 1, expect.objectContaining({ title: 'Call the ferry' }))
    expect(saved).toHaveBeenCalledWith('new')
  })

  it('keeps an upload out of another item that was opened meanwhile', async () => {
    let stored!: (file: { id: string; file_name: string }) => void
    vi.mocked(pickFiles).mockResolvedValue([new File([], 'ticket.pdf')])
    vi.mocked(uploadImage).mockReturnValue(new Promise((resolve) => (stored = resolve as never)))
    await open(emptyItem('note', { title: 'First' }))
    const attach = [...document.querySelectorAll('button')].find((b) => b.textContent.includes('Add PDF or picture'))
    attach!.click()
    await flushPromises()
    form.value = emptyItem('note', { title: 'Second' })
    await flushPromises()
    stored({ id: 'doc', file_name: 'ticket.pdf' })
    await flushPromises()
    expect(form.value.document_ids).toEqual([])
  })
})
