import { mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import OpenVue from 'openvue/config'
import { describe, expect, it } from 'vitest'

import { i18n } from '@/core/i18n'
import { item } from '@/features/trips/__tests__/tripFixtures'
import ItemCard from '@/features/trips/components/ItemCard.vue'

const card = (values: { draft: boolean; editable?: boolean; selected?: boolean }) =>
  mount(ItemCard, {
    props: { item: item('Opera', { draft: values.draft }), editable: values.editable ?? true, selected: values.selected ?? false },
    global: { plugins: [i18n, OpenVue, createPinia()] },
  })
const labels = (wrapper: ReturnType<typeof card>) => wrapper.findAll('button').map((b) => b.text())

describe('ItemCard', () => {
  it('accepts or deletes a draft without opening it', async () => {
    const wrapper = card({ draft: true })
    for (const label of ['Accept', 'Delete']) await wrapper.findAll('button').find((b) => b.text() === label)!.trigger('click')
    expect([wrapper.emitted('accept')?.length, wrapper.emitted('remove')?.length]).toEqual([1, 1])
  })

  it('offers to delete an opened draft only once', () => {
    expect(labels(card({ draft: true, selected: true })).filter((label) => label === 'Delete')).toHaveLength(1)
  })

  it('has no such buttons on other items or for people who may only look', () => {
    expect(labels(card({ draft: false }))).not.toContain('Accept')
    expect(labels(card({ draft: true, editable: false }))).not.toContain('Accept')
  })
})
